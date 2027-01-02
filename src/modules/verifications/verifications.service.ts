import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
} from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import { contains } from "../../common/utils/contains";
import { found } from "../../common/utils/found";
import { placeSelect, toPlace } from "../../common/utils/place";
import { AuditService } from "../audit/audit.service";
import { MailService } from "../mail/mail.service";
import { PrismaService } from "../prisma/prisma.service";
import type { QueueQueryDto, ReviewDto } from "./dto/verification.dto";
import { subjects } from "./dto/verification.dto";
import { verificationEmail } from "./verification-email";

type Subject =
  { userId: string } | { businessId: string } | { employerId: string };

const include = {
  user: {
    select: {
      id: true,
      fullName: true,
      registeredById: true,
      community: placeSelect,
      workerProfile: { select: { occupation: true } },
      professionalProfile: { select: { occupation: true } },
    },
  },
  business: {
    select: {
      id: true,
      name: true,
      category: true,
      ownerId: true,
      registeredById: true,
      community: placeSelect,
    },
  },
  employer: {
    select: {
      id: true,
      name: true,
      industry: true,
      location: true,
      members: { select: { userId: true } },
    },
  },
} satisfies Prisma.VerificationInclude;
type Row = Prisma.VerificationGetPayload<{ include: typeof include }>;

@Injectable()
export class VerificationsService {
  private readonly logger = new Logger(VerificationsService.name);

  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  /** Puts a record in the queue, unless it is already waiting. A verified record goes back only when `recheck` is true. */
  async request(
    tx: Prisma.TransactionClient,
    subject: Subject,
    recheck: boolean,
  ) {
    if (
      await tx.verification.count({ where: { ...subject, status: "PENDING" } })
    )
      return;
    const current = await tx.verification.findFirst({
      where: subject,
      orderBy: { createdAt: "desc" },
    });
    if (current?.status === "VERIFIED" && !recheck) return;
    await tx.verification.create({ data: subject });
    await this.setStatus(tx, subject, "PENDING");
  }

  async queue(
    reviewerId: string,
    { type, q, lga, page, limit }: QueueQueryDto,
  ) {
    const place = lga ? { community: { lga: { name: lga } } } : {};
    const named = q ? { name: contains(q) } : {};
    const matches = {
      person: {
        user: {
          is: {
            ...place,
            ...(q && {
              OR: [
                { fullName: contains(q) },
                { phone: contains(q.replace(/^0/, "")) },
                { email: contains(q) },
              ],
            }),
          },
        },
      },
      business: { business: { is: { ...place, ...named } } },
      employer: { employer: { is: named } },
    } satisfies Record<string, Prisma.VerificationWhereInput>;
    const where: Prisma.VerificationWhereInput = {
      status: "PENDING",
      OR: (type ? [type] : subjects)
        .filter((subject) => !(lga && subject === "employer"))
        .map((subject) => matches[subject]),
    };
    const [rows, total] = await Promise.all([
      this.db.verification.findMany({
        where,
        include,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        ...paginate(page, limit),
      }),
      this.db.verification.count({ where }),
    ]);
    return new Paginated(
      rows.map((row) => ({
        ...this.publicParts(row),
        id: row.id,
        since: row.createdAt,
        canReview: !this.conflict(row, reviewerId),
      })),
      total,
      page,
      limit,
    );
  }

  async review(reviewerId: string, id: string, { status, note }: ReviewDto) {
    if (status !== "VERIFIED" && !note)
      throw new BadRequestException("Say what needs to change.");
    const row = found(
      await this.db.verification.findUnique({ where: { id }, include }),
      "Verification",
    );
    const conflict = this.conflict(row, reviewerId);
    if (conflict) throw new ForbiddenException(conflict);
    await this.db.$transaction(async (tx) => {
      // Claims the row, so two officers cannot both decide it.
      const { count } = await tx.verification.updateMany({
        where: { id, status: "PENDING" },
        data: {
          status,
          note,
          reviewedById: reviewerId,
          reviewedAt: new Date(),
        },
      });
      if (!count)
        throw new ConflictException(
          "Another officer has already reviewed this.",
        );
      const { subject, type, subjectId } = this.describe(row);
      await this.setStatus(tx, subject, status);
      await this.audit.record(
        {
          actorId: reviewerId,
          action: `${type}.${status.toLowerCase()}`,
          entity: {
            person: "User",
            business: "Business",
            employer: "Employer",
          }[type],
          entityId: subjectId,
        },
        tx,
      );
    });
    // Not awaited: the decision is saved, so the officer does not wait for the email.
    void this.tell(row, { status, note }).catch((error: Error) =>
      this.logger.error(`No verification email sent. ${error.message}`),
    );
    return { id, status };
  }

  /** Emails the result to the person, the business owner or the people of the company. */
  private async tell(row: Row, { status, note }: ReviewDto) {
    const { type, name } = this.describe(row);
    const { user, business, employer } = row;
    const ids = user
      ? [user.id]
      : business
        ? [business.ownerId]
        : employer!.members.map((m) => m.userId);
    const people = await this.db.user.findMany({
      where: { id: { in: ids }, status: "ACTIVE" },
      select: { email: true, fullName: true },
    });
    // The login page sends people who are already logged in to their own dashboard.
    const url = this.mail.siteUrl("/login");
    await Promise.all(
      people.map(({ email, fullName }) =>
        this.mail.send({
          to: email,
          ...verificationEmail({ fullName, type, name, status, note, url }),
        }),
      ),
    );
  }

  /** Why this officer may not review this record, or null. */
  private conflict({ user, business, employer }: Row, reviewerId: string) {
    if ((user ?? business)?.registeredById === reviewerId)
      return "You registered this record, so another officer must check it.";
    if (
      user?.id === reviewerId ||
      business?.ownerId === reviewerId ||
      employer?.members.some((m) => m.userId === reviewerId)
    )
      return "You cannot review your own record.";
    return null;
  }

  private publicParts(row: Row) {
    const { subject: _, ...parts } = this.describe(row);
    return parts;
  }

  private describe({ user, business, employer }: Row) {
    if (user)
      return {
        type: "person" as const,
        subjectId: user.id,
        subject: { userId: user.id },
        name: user.fullName,
        kind:
          (user.workerProfile ?? user.professionalProfile)?.occupation ?? null,
        ...toPlace(user.community),
      };
    if (business)
      return {
        type: "business" as const,
        subjectId: business.id,
        subject: { businessId: business.id },
        name: business.name,
        kind: business.category,
        ...toPlace(business.community),
      };
    const e = employer!;
    return {
      type: "employer" as const,
      subjectId: e.id,
      subject: { employerId: e.id },
      name: e.name,
      kind: e.industry,
      community: e.location,
      lga: null,
    };
  }

  private async setStatus(
    tx: Prisma.TransactionClient,
    subject: Subject,
    verificationStatus: "PENDING" | ReviewDto["status"],
  ) {
    const data = { verificationStatus };
    if ("userId" in subject)
      await tx.user.update({ where: { id: subject.userId }, data });
    else if ("businessId" in subject)
      await tx.business.update({ where: { id: subject.businessId }, data });
    else await tx.employer.update({ where: { id: subject.employerId }, data });
  }
}
