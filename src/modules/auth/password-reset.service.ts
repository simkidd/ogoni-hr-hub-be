import { BadRequestException, Injectable } from "@nestjs/common";
import * as argon2 from "argon2";
import { createToken, hashToken } from "../../common/utils/token";
import { AuditService } from "../audit/audit.service";
import { MailService } from "../mail/mail.service";
import { PrismaService } from "../prisma/prisma.service";
import { STAFF_ROLES } from "../roles/roles.constants";
import type { ResetPasswordDto } from "./dto/auth.dto";

const PURPOSE = "PASSWORD_RESET";
const MINUTE = 60_000;
const VALID_MS = 60 * MINUTE;
/** So nobody can fill another person's inbox. */
const MAX_PER_HOUR = 5;

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly db: PrismaService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
  ) {}

  /** Does nothing for an unknown email. The caller must not tell the visitor which it was. */
  async request(email: string) {
    const user = await this.db.user.findUnique({
      where: { email },
      include: { roles: { include: { role: true } } },
    });
    if (!user || user.status !== "ACTIVE") return;
    const since = (ms: number) => ({ gte: new Date(Date.now() - ms) });
    const sent = (ms: number) =>
      this.db.verificationCode.count({
        where: { userId: user.id, purpose: PURPOSE, createdAt: since(ms) },
      });
    if ((await sent(MINUTE)) || (await sent(60 * MINUTE)) >= MAX_PER_HOUR)
      return;
    const token = createToken();
    const { id } = await this.db.verificationCode.create({
      data: {
        userId: user.id,
        purpose: PURPOSE,
        codeHash: hashToken(token),
        expiresAt: new Date(Date.now() + VALID_MS),
      },
    });
    const staff = user.roles.some(({ role }) =>
      STAFF_ROLES.includes(role.name),
    );
    try {
      await this.mail.send({
        to: user.email,
        subject: "Set a new password",
        lines: [
          `Hello ${user.fullName},`,
          "Someone asked to set a new password for your OGONI HR HUB account. If it was you, use the button below. It works once, for one hour.",
          "If it was not you, ignore this email. Your password stays the same.",
        ],
        action: {
          label: "Set a new password",
          url: this.mail.siteUrl(
            staff ? "/admin/reset-password" : "/reset-password",
            { token },
          ),
        },
      });
    } catch (error) {
      // It never arrived, so the person may ask again at once.
      await this.db.verificationCode.delete({ where: { id } });
      throw error;
    }
  }

  /** Sets the password and ends every session, in case someone else knew the old one. */
  async reset({ token, password }: ResetPasswordDto) {
    const expired = () =>
      new BadRequestException(
        "This link has expired or was already used. Ask for a new one.",
      );
    const code = await this.db.verificationCode.findFirst({
      where: {
        purpose: PURPOSE,
        codeHash: hashToken(token),
        usedAt: null,
        expiresAt: { gt: new Date() },
        user: { status: "ACTIVE" },
      },
    });
    if (!code) throw expired();
    const { id, userId } = code;
    const passwordHash = await argon2.hash(password);
    await this.db.$transaction(async (tx) => {
      const now = new Date();
      // Claimed first, so one link cannot set two passwords.
      const { count } = await tx.verificationCode.updateMany({
        where: { id, usedAt: null },
        data: { usedAt: now },
      });
      if (!count) throw expired();
      await tx.verificationCode.updateMany({
        where: { userId, purpose: PURPOSE, usedAt: null },
        data: { usedAt: now },
      });
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.refreshToken.updateMany({
        where: {
          userId,
          OR: [{ revokedAt: null }, { rotatedAt: { not: null } }],
        },
        // Without `rotatedAt`, a token that was just swapped gets no second use.
        data: { revokedAt: now, rotatedAt: null },
      });
      await this.audit.record(
        {
          actorId: userId,
          action: "auth.reset_password",
          entity: "User",
          entityId: userId,
        },
        tx,
      );
    });
  }
}
