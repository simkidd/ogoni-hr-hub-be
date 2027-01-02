import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
} from "@nestjs/common";
import { randomBytes } from "crypto";
import type { FundingStatus, Prisma } from "../../generated/prisma/client";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import type { AuthUser } from "../../common/types/auth-user.type";
import { contains } from "../../common/utils/contains";
import { found } from "../../common/utils/found";
import { AuditService } from "../audit/audit.service";
import { MailService } from "../mail/mail.service";
import { PrismaService } from "../prisma/prisma.service";
import { StorageService } from "../storage/storage.service";
import type {
  DecideApplicationDto,
  ListApplicationsQueryDto,
  ListProgrammesQueryDto,
  SaveProgrammeDto,
  StartApplicationDto,
  UpdateApplicationDto,
} from "./dto/funding.dto";
import { fundingEmail } from "./funding-email";

const programmeSelect = {
  id: true,
  name: true,
  sponsor: true,
  type: true,
  maxAmount: true,
  supports: true,
  eligibility: true,
  requiredDocuments: true,
  status: true,
  closesAt: true,
} satisfies Prisma.FundingProgrammeSelect;
const applicationSelect = {
  id: true,
  reference: true,
  amountRequested: true,
  purpose: true,
  status: true,
  submittedAt: true,
  updatedAt: true,
  programme: {
    select: {
      id: true,
      name: true,
      sponsor: true,
      maxAmount: true,
      requiredDocuments: true,
    },
  },
  business: { select: { id: true, name: true } },
  history: {
    select: { status: true, note: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.FundingApplicationSelect;

const past = (date: Date | null) => date !== null && date <= new Date();
/** Deadlines pass without anyone editing the programme. */
const toProgramme = <T extends { status: string; closesAt: Date | null }>(
  p: T,
) => ({
  ...p,
  status: p.status === "OPEN" && past(p.closesAt) ? "CLOSED" : p.status,
});
const toApplication = <
  T extends Prisma.FundingApplicationGetPayload<{
    select: typeof applicationSelect;
  }>,
>({
  history,
  ...a
}: T) => ({
  ...a,
  history: history.map(({ createdAt, ...h }) => ({ ...h, at: createdAt })),
});

const nextSteps: Partial<Record<FundingStatus, FundingStatus[]>> = {
  SUBMITTED: ["UNDER_REVIEW", "REJECTED"],
  UNDER_REVIEW: ["SHORTLISTED", "REJECTED"],
  SHORTLISTED: ["APPROVED", "REJECTED"],
};

@Injectable()
export class FundingService {
  private readonly logger = new Logger(FundingService.name);

  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly mail: MailService,
  ) {}

  async programmes({
    type,
    sponsor,
    amount,
    status,
    page,
    limit,
  }: ListProgrammesQueryDto) {
    const now = new Date();
    const live = { OR: [{ closesAt: null }, { closesAt: { gt: now } }] };
    const where: Prisma.FundingProgrammeWhereInput = {
      AND: [
        { status: { not: "DRAFT" } },
        type ? { type } : {},
        sponsor ? { sponsor } : {},
        amount ? { maxAmount: { gte: amount } } : {},
        status === "OPEN"
          ? { status, ...live }
          : status === "CLOSED"
            ? { OR: [{ status }, { status: "OPEN", closesAt: { lte: now } }] }
            : status
              ? { status }
              : {},
      ],
    };
    const [rows, total] = await Promise.all([
      this.db.fundingProgramme.findMany({
        where,
        select: programmeSelect,
        orderBy: [
          { status: "asc" },
          { closesAt: { sort: "asc", nulls: "last" } },
          { id: "asc" },
        ],
        ...paginate(page, limit),
      }),
      this.db.fundingProgramme.count({ where }),
    ]);
    return new Paginated(rows.map(toProgramme), total, page, limit);
  }

  async filters() {
    const rows = await this.db.fundingProgramme.findMany({
      where: { status: { not: "DRAFT" } },
      distinct: ["sponsor"],
      select: { sponsor: true },
      orderBy: { sponsor: "asc" },
    });
    return { sponsors: rows.map((r) => r.sponsor) };
  }

  async programme(id: string) {
    return toProgramme(
      found(
        await this.db.fundingProgramme.findFirst({
          where: { id, status: { not: "DRAFT" } },
          select: programmeSelect,
        }),
        "Funding programme",
      ),
    );
  }

  async manage() {
    const rows = await this.db.fundingProgramme.findMany({
      select: {
        ...programmeSelect,
        _count: {
          select: { applications: { where: { status: { not: "DRAFT" } } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(({ _count, ...p }) => ({
      ...toProgramme(p),
      applications: _count.applications,
    }));
  }

  async addProgramme(adminId: string, dto: SaveProgrammeDto) {
    const programme = await this.db.fundingProgramme.create({
      data: dto,
      select: programmeSelect,
    });
    await this.audit.record({
      actorId: adminId,
      action: "funding.add_programme",
      entity: "FundingProgramme",
      entityId: programme.id,
    });
    return programme;
  }

  async updateProgramme(adminId: string, id: string, dto: SaveProgrammeDto) {
    const programme = await this.db.fundingProgramme.update({
      where: { id },
      data: { ...dto, closesAt: dto.closesAt ?? null },
      select: programmeSelect,
    });
    await this.audit.record({
      actorId: adminId,
      action: "funding.update_programme",
      entity: "FundingProgramme",
      entityId: id,
    });
    return programme;
  }

  /** Drafts are private to the applicant. */
  async applications({
    status,
    programmeId,
    q,
    page,
    limit,
  }: ListApplicationsQueryDto) {
    const where: Prisma.FundingApplicationWhereInput = {
      status: status ?? { not: "DRAFT" },
      ...(programmeId && { programmeId }),
      ...(q && {
        OR: [
          { business: { name: contains(q) } },
          { applicant: { fullName: contains(q) } },
        ],
      }),
    };
    const [rows, total] = await Promise.all([
      this.db.fundingApplication.findMany({
        where,
        select: {
          ...applicationSelect,
          applicant: { select: { id: true, fullName: true } },
        },
        orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
        ...paginate(page, limit),
      }),
      this.db.fundingApplication.count({ where }),
    ]);
    return new Paginated(rows.map(toApplication), total, page, limit);
  }

  async mine(applicantId: string) {
    return (
      await this.db.fundingApplication.findMany({
        where: { applicantId },
        select: applicationSelect,
        orderBy: { createdAt: "desc" },
      })
    ).map(toApplication);
  }

  async application(user: AuthUser, id: string) {
    const reviews =
      user.roles.includes("ADMIN") || user.roles.includes("FUNDING_REVIEWER");
    const row = await this.db.fundingApplication.findFirst({
      where: {
        id,
        OR: [
          { applicantId: user.id },
          ...(reviews ? [{ status: { not: "DRAFT" as const } }] : []),
        ],
      },
      select: {
        ...applicationSelect,
        applicant: {
          select: { id: true, fullName: true, phone: true, email: true },
        },
        business: {
          select: {
            id: true,
            name: true,
            category: true,
            description: true,
            yearsOperating: true,
            employeeCount: true,
            mainChallenge: true,
            verificationStatus: true,
          },
        },
        documents: {
          select: {
            id: true,
            type: true,
            fileName: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });
    return toApplication(found(row, "Application"));
  }

  async start(
    user: AuthUser,
    { programmeId, businessId }: StartApplicationDto,
  ) {
    await this.ownBusiness(user, businessId);
    await this.openProgramme(programmeId);
    const { id } = await this.db.$transaction(async (tx) => {
      await this.assertFirstApplication(tx, programmeId, businessId);
      return tx.fundingApplication.create({
        data: {
          reference: `OG-${randomBytes(4).toString("hex").toUpperCase()}`,
          programmeId,
          businessId,
          applicantId: user.id,
          history: { create: { status: "DRAFT", changedById: user.id } },
        },
      });
    });
    return this.application(user, id);
  }

  async update(user: AuthUser, id: string, dto: UpdateApplicationDto) {
    const { businessId } = dto;
    if (businessId) await this.ownBusiness(user, businessId);
    await this.db.$transaction(async (tx) => {
      const where = { id, applicantId: user.id, status: "DRAFT" as const };
      const draft = found(
        await tx.fundingApplication.findFirst({ where }),
        "Draft application",
      );
      if (businessId && businessId !== draft.businessId)
        await this.assertFirstApplication(tx, draft.programmeId, businessId);
      const { count } = await tx.fundingApplication.updateMany({
        where,
        data: dto,
      });
      found(count || null, "Draft application");
    });
    return this.application(user, id);
  }

  /** Only a draft can be deleted. Its files go too. */
  async remove(user: AuthUser, id: string) {
    await this.db.$transaction(
      async (tx) => {
        // Holds the draft, so it cannot be submitted while its files are being deleted.
        await tx.$queryRaw`SELECT id FROM funding_applications WHERE id = ${id}::uuid FOR UPDATE`;
        const { documents } = found(
          await tx.fundingApplication.findFirst({
            where: { id, applicantId: user.id, status: "DRAFT" },
            select: { documents: { select: { storagePath: true } } },
          }),
          "Draft application",
        );
        for (const { storagePath } of documents)
          await this.storage.remove(storagePath);
        await tx.document.deleteMany({ where: { fundingApplicationId: id } });
        await tx.fundingApplication.delete({ where: { id } });
      },
      { timeout: 30_000 },
    );
  }

  async submit(user: AuthUser, id: string) {
    const draft = found(
      await this.db.fundingApplication.findFirst({
        where: { id, applicantId: user.id, status: "DRAFT" },
        include: {
          documents: true,
          business: { select: { verificationStatus: true } },
        },
      }),
      "Draft application",
    );
    const programme = await this.openProgramme(draft.programmeId);
    const problems = [
      ...(draft.business.verificationStatus !== "VERIFIED"
        ? ["An officer must verify your business before you can send this."]
        : []),
      ...(!draft.amountRequested
        ? ["Enter the amount you need."]
        : draft.amountRequested > programme.maxAmount
          ? ["The amount is more than this programme offers."]
          : []),
      ...(!draft.purpose ? ["Say how you will use the money."] : []),
      ...programme.requiredDocuments
        .filter((type) => !draft.documents.some((d) => d.type === type))
        .map(
          (type) =>
            `Upload this document: ${type.toLowerCase().replaceAll("_", " ")}.`,
        ),
    ];
    if (problems.length) throw new BadRequestException(problems);
    await this.move(id, "DRAFT", "SUBMITTED", user.id);
    return this.application(user, id);
  }

  async decide(
    user: AuthUser,
    id: string,
    { status, note }: DecideApplicationDto,
  ) {
    const application = found(
      await this.db.fundingApplication.findFirst({
        where: { id, status: { not: "DRAFT" } },
      }),
      "Application",
    );
    if (application.applicantId === user.id)
      throw new ForbiddenException("You cannot review your own application.");
    if (!nextSteps[application.status]?.includes(status))
      throw new ConflictException("The application cannot move to that step.");
    if (status === "REJECTED" && !note)
      throw new BadRequestException("Say why the application was rejected.");
    await this.move(id, application.status, status, user.id, note);
    // Not awaited: the decision is saved, so the reviewer does not wait for the email.
    void this.tell(id, status, note).catch((error: Error) =>
      this.logger.error(`No funding email sent. ${error.message}`),
    );
    return this.application(user, id);
  }

  /** Emails the applicant, unless the step is not news to them. */
  private async tell(id: string, status: FundingStatus, note?: string | null) {
    const a = await this.db.fundingApplication.findUniqueOrThrow({
      where: { id },
      select: {
        reference: true,
        amountRequested: true,
        programme: { select: { name: true } },
        business: { select: { name: true } },
        applicant: { select: { email: true, fullName: true, status: true } },
      },
    });
    const email = fundingEmail({
      fullName: a.applicant.fullName,
      programme: a.programme.name,
      business: a.business.name,
      amount: a.amountRequested,
      reference: a.reference,
      status,
      note,
      // The login page sends people who are already logged in to their own dashboard.
      url: this.mail.siteUrl("/login"),
    });
    if (email && a.applicant.status === "ACTIVE")
      await this.mail.send({ to: a.applicant.email, ...email });
  }

  private async ownBusiness(user: AuthUser, id: string) {
    found(
      await this.db.business.findFirst({ where: { id, ownerId: user.id } }),
      "Business",
    );
  }

  /** A business can apply once for each programme, and again after a rejection. */
  private async assertFirstApplication(
    tx: Prisma.TransactionClient,
    programmeId: string,
    businessId: string,
  ) {
    // Holds the business row, so two clicks cannot start two applications.
    await tx.$queryRaw`SELECT id FROM businesses WHERE id = ${businessId}::uuid FOR UPDATE`;
    if (
      await tx.fundingApplication.count({
        where: { programmeId, businessId, status: { not: "REJECTED" } },
      })
    )
      throw new ConflictException(
        "This business already has an application for this programme.",
      );
  }

  /** The status and its history row always change together. */
  private move(
    id: string,
    from: FundingStatus,
    to: FundingStatus,
    actorId: string,
    note?: string | null,
  ) {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.fundingApplication.updateMany({
        where: { id, status: from },
        data: {
          status: to,
          ...(to === "SUBMITTED" && { submittedAt: new Date() }),
        },
      });
      if (!count)
        throw new ConflictException(
          "The application has already changed. Reload and try again.",
        );
      await tx.fundingStatusHistory.create({
        data: { applicationId: id, status: to, changedById: actorId, note },
      });
      await this.audit.record(
        {
          actorId,
          action: `funding.${to.toLowerCase()}`,
          entity: "FundingApplication",
          entityId: id,
        },
        tx,
      );
    });
  }

  private async openProgramme(id: string) {
    const programme = found(
      await this.db.fundingProgramme.findFirst({
        where: { id, status: { not: "DRAFT" } },
      }),
      "Funding programme",
    );
    if (programme.status !== "OPEN" || past(programme.closesAt))
      throw new ConflictException("This programme is not taking applications.");
    return programme;
  }
}
