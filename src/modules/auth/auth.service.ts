import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import type { Prisma } from "../../generated/prisma/client";
import type { AuthUser } from "../../common/types/auth-user.type";
import { isUniqueViolation } from "../../common/utils/prisma-error";
import { safeUser } from "../../common/utils/safe-user";
import { createToken, hashToken } from "../../common/utils/token";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { STAFF_ROLES } from "../roles/roles.constants";
import { LoginDto, RegisterDto } from "./dto/auth.dto";

/** Two tabs, or a reload mid-request, can send the same refresh token twice. */
const ROTATION_GRACE_MS = 10_000;

@Injectable()
export class AuthService {
  constructor(
    private readonly db: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async register(dto: RegisterDto) {
    const user = await this.createAccount(dto);
    await this.recordAuth(user.id, "auth.register");
    return this.issue(user.id);
  }

  /** Creates an account without signing in. `extra` holds fields the person did not send themselves. */
  async createAccount(
    {
      password,
      accountType,
      ...data
    }: Omit<RegisterDto, "accountType"> & { accountType: string },
    extra: Partial<Prisma.UserUncheckedCreateInput> = {},
  ) {
    await this.assertAvailable(data);
    const passwordHash = await argon2.hash(password);
    const createUser = this.db.user.create({
      data: {
        ...data,
        ...extra,
        passwordHash,
        roles: {
          create: {
            role: {
              connectOrCreate: {
                where: { name: accountType },
                create: { name: accountType },
              },
            },
          },
        },
      },
    });
    return createUser.catch(async (error: unknown) => {
      // A simultaneous registration may have taken the email or phone.
      if (isUniqueViolation(error)) await this.assertAvailable(data);
      throw error;
    });
  }

  /** For members. Staff have their own login. */
  login(dto: LoginDto) {
    return this.logIn(dto, false);
  }

  staffLogin(dto: LoginDto) {
    return this.logIn(dto, true);
  }

  private async logIn({ email, password }: LoginDto, forStaff: boolean) {
    const user = await this.db.user.findUnique({
      where: { email },
      include: { roles: { include: { role: true } } },
    });
    if (
      !user ||
      user.status !== "ACTIVE" ||
      !(await argon2.verify(user.passwordHash, password)) ||
      // Same message as a wrong password, so neither login reveals who is staff.
      user.roles.some(({ role }) => STAFF_ROLES.includes(role.name)) !==
        forStaff
    )
      throw new UnauthorizedException("Email or password is incorrect.");
    await this.recordAuth(
      user.id,
      forStaff ? "auth.staff_login" : "auth.login",
    );
    return this.issue(user.id);
  }

  /** Rotates the refresh token. Reuse after the grace period ends every session for that user. */
  async refresh(token?: string) {
    const row = token
      ? await this.db.refreshToken.findUnique({
          where: { tokenHash: hashToken(token) },
          include: { user: true },
        })
      : null;
    if (!row || row.expiresAt < new Date() || row.user.status !== "ACTIVE")
      throw new UnauthorizedException("Log in again.");
    const now = new Date();
    const claimed = await this.db.refreshToken.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: now, rotatedAt: now },
    });
    if (!claimed.count && !(await this.rotatedJustNow(row.id))) {
      await this.db.refreshToken.updateMany({
        where: { userId: row.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      throw new UnauthorizedException("Log in again.");
    }
    return this.issue(row.userId);
  }

  async logout(token?: string) {
    if (token)
      await this.db.refreshToken.updateMany({
        where: { tokenHash: hashToken(token) },
        data: { revokedAt: new Date(), rotatedAt: null },
      });
  }

  async me({ id, roles }: AuthUser) {
    return {
      ...(await this.db.user.findUniqueOrThrow({
        where: { id },
        select: safeUser,
      })),
      roles,
    };
  }

  private async rotatedJustNow(id: string) {
    const since = new Date(Date.now() - ROTATION_GRACE_MS);
    return (
      (await this.db.refreshToken.count({
        where: { id, rotatedAt: { gte: since } },
      })) > 0
    );
  }

  private async issue(userId: string) {
    const refreshToken = createToken();
    const days = Number(this.config.get("REFRESH_TOKEN_TTL_DAYS", 14));
    const expiresAt = new Date(Date.now() + days * 86_400_000);
    await this.db.refreshToken.create({
      data: { userId, tokenHash: hashToken(refreshToken), expiresAt },
    });
    const roles = await this.db.userRole.findMany({
      where: { userId },
      include: { role: true },
    });
    return {
      accessToken: await this.jwt.signAsync({ sub: userId }),
      refreshToken,
      // Lets the frontend route people before a page loads. The API never accepts it as proof of access.
      sessionToken: await this.jwt.signAsync(
        { roles: roles.map(({ role }) => role.name) },
        {
          secret: this.config.getOrThrow<string>("SESSION_COOKIE_SECRET"),
          expiresIn: days * 86_400,
        },
      ),
      expiresAt,
    };
  }

  private async assertAvailable({
    email,
    phone,
  }: Pick<RegisterDto, "email" | "phone">) {
    const exists = await this.db.user.findFirst({
      where: { OR: [{ email }, { phone }] },
    });
    if (exists)
      throw new ConflictException(
        "An account with these details already exists.",
      );
  }

  private recordAuth(userId: string, action: string) {
    return this.audit.record({
      actorId: userId,
      action,
      entity: "User",
      entityId: userId,
    });
  }
}
