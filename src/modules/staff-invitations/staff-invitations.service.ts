import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from "@nestjs/common";
import { found } from "../../common/utils/found";
import { normalizeName } from "../../common/utils/normalize-name";
import { createToken, hashToken } from "../../common/utils/token";
import { AuditService } from "../audit/audit.service";
import { AuthService } from "../auth/auth.service";
import { MailService } from "../mail/mail.service";
import { PrismaService } from "../prisma/prisma.service";
import type {
  AcceptInvitationDto,
  InviteStaffDto,
} from "./dto/staff-invitation.dto";

const VALID_DAYS = 7;
/** How the email names each job. */
const JOBS: Record<string, string> = {
  REGISTRATION_OFFICER: "a registration officer",
  VERIFICATION_OFFICER: "a verification officer",
  FUNDING_REVIEWER: "a funding reviewer",
  ADMIN: "an administrator",
};

@Injectable()
export class StaffInvitationsService {
  private readonly logger = new Logger(StaffInvitationsService.name);

  constructor(
    private readonly db: PrismaService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  async list() {
    const rows = await this.db.staffInvitation.findMany({
      select: {
        id: true,
        email: true,
        expiresAt: true,
        acceptedAt: true,
        revokedAt: true,
        createdAt: true,
        role: { select: { name: true } },
        centre: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(({ role, ...row }) => ({ ...row, role: role.name }));
  }

  async invite(adminId: string, { email, role, centreId }: InviteStaffDto) {
    if (centreId && role !== "REGISTRATION_OFFICER")
      throw new BadRequestException(
        "Only registration officers belong to a centre.",
      );
    const centre = centreId
      ? found(
          await this.db.centre.findUnique({ where: { id: centreId } }),
          "Centre",
        )
      : null;
    if (await this.db.user.count({ where: { email } }))
      throw new ConflictException("An account with this email already exists.");
    const token = createToken();
    const { id } = found(
      await this.db.role.findUnique({ where: { name: role } }),
      "Role",
    );
    const invitation = await this.db.$transaction(async (tx) => {
      // A new invitation replaces an earlier one that was not used.
      await tx.staffInvitation.updateMany({
        where: { email, acceptedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return tx.staffInvitation.create({
        data: {
          email,
          roleId: id,
          centreId,
          tokenHash: hashToken(token),
          invitedById: adminId,
          expiresAt: new Date(Date.now() + VALID_DAYS * 86_400_000),
        },
        include: { invitedBy: { select: { fullName: true } } },
      });
    });
    await this.audit.record({
      actorId: adminId,
      action: "staff.invite",
      entity: "StaffInvitation",
      entityId: invitation.id,
      metadata: { role },
    });
    const sent = await this.email(
      email,
      token,
      `${invitation.invitedBy.fullName} invited you to join OGONI HR HUB as ${JOBS[role]}${centre ? ` at ${centre.name}` : ""}.`,
    );
    return {
      id: invitation.id,
      email,
      role,
      expiresAt: invitation.expiresAt,
      ...(!sent && { token }),
    };
  }

  /** The invitation stays open when the email fails: the admin can still pass the link on. */
  private async email(to: string, token: string, intro: string) {
    try {
      return await this.mail.send({
        to,
        subject: "Your invitation to OGONI HR HUB",
        lines: [
          "Hello,",
          `${intro} Use the button below to create your staff account. It works once, for ${VALID_DAYS} days.`,
          "If you did not expect this, ignore this email.",
        ],
        action: {
          label: "Create your account",
          url: this.mail.siteUrl("/admin/join", { token }),
        },
      });
    } catch (error) {
      this.logger.error(
        `No invitation email sent. ${(error as Error).message}`,
      );
      return false;
    }
  }

  async revoke(adminId: string, id: string) {
    const { count } = await this.db.staffInvitation.updateMany({
      where: { id, acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    found(count || null, "Open invitation");
    await this.audit.record({
      actorId: adminId,
      action: "staff.cancel_invitation",
      entity: "StaffInvitation",
      entityId: id,
    });
  }

  async accept({ token, fullName, phone, password }: AcceptInvitationDto) {
    const open = {
      tokenHash: hashToken(token),
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    };
    const invitation = found(
      await this.db.staffInvitation.findFirst({
        where: open,
        include: { role: true },
      }),
      "Open invitation",
    );
    // Claimed first, so one invitation cannot make two accounts.
    const { count } = await this.db.staffInvitation.updateMany({
      where: open,
      data: { acceptedAt: new Date() },
    });
    found(count || null, "Open invitation");
    const { centreId, email, role } = invitation;
    try {
      const user = await this.auth.createAccount(
        {
          email,
          phone,
          password,
          fullName: normalizeName(fullName),
          accountType: role.name,
        },
        {
          verificationStatus: "VERIFIED",
          ...(centreId && { centres: { create: { centreId } } }),
        },
      );
      await this.audit.record({
        actorId: user.id,
        action: "staff.accept_invitation",
        entity: "User",
        entityId: user.id,
      });
    } catch (error) {
      // For example, the phone number is taken. Let the person try again.
      await this.db.staffInvitation.update({
        where: { id: invitation.id },
        data: { acceptedAt: null },
      });
      throw error;
    }
  }
}
