import { ConflictException, Injectable } from "@nestjs/common";
import type { ApplicantsQueryDto } from "../../common/dto/applicants-query.dto";
import type { PageQueryDto } from "../../common/dto/page-query.dto";
import type { Prisma } from "../../generated/prisma/client";
import { Paginated } from "../../common/types/api-response.type";
import { applicantCounts } from "../../common/utils/applicant-counts";
import { paginate } from "../../common/utils/paginate";
import { found } from "../../common/utils/found";
import { isUniqueViolation } from "../../common/utils/prisma-error";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import type {
  ApplyScholarshipDto,
  DecideScholarshipDto,
  SaveScholarshipDto,
} from "./dto/scholarship.dto";

const open = () => ({
  status: "OPEN" as const,
  OR: [{ closesAt: null }, { closesAt: { gt: new Date() } }],
});
const omit = { createdAt: true, updatedAt: true } as const;

@Injectable()
export class ScholarshipsService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Open now, closing soonest first. */
  list(query: PageQueryDto) {
    return this.page(open(), query);
  }

  /** For staff: all of them, drafts too, newest first. */
  async manage() {
    const [rows, counts] = await Promise.all([
      this.db.scholarship.findMany({
        omit,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      }),
      this.db.scholarshipApplication.groupBy({
        by: ["scholarshipId", "status"],
        _count: true,
      }),
    ]);
    return rows.map((row) => ({
      ...row,
      applicants: applicantCounts(
        counts.filter((c) => c.scholarshipId === row.id),
      ),
    }));
  }

  async one(id: string) {
    return found(
      await this.db.scholarship.findFirst({
        where: { id, status: { not: "DRAFT" } },
        omit,
      }),
      "Scholarship",
    );
  }

  async add(adminId: string, dto: SaveScholarshipDto) {
    const row = await this.db.scholarship.create({ data: dto, omit });
    await this.record(adminId, "add", row.id);
    return row;
  }

  async update(adminId: string, id: string, dto: SaveScholarshipDto) {
    const row = await this.db.scholarship.update({
      where: { id },
      data: dto,
      omit,
    });
    await this.record(adminId, "update", id);
    return row;
  }

  async apply(userId: string, scholarshipId: string, dto: ApplyScholarshipDto) {
    found(
      await this.db.scholarship.findFirst({
        where: { id: scholarshipId, ...open() },
      }),
      "Open scholarship",
    );
    const again = await this.db.scholarshipApplication.updateMany({
      where: { scholarshipId, userId, status: "WITHDRAWN" },
      data: { ...dto, status: "SUBMITTED", submittedAt: new Date() },
    });
    if (!again.count)
      await this.db.scholarshipApplication
        .create({ data: { ...dto, scholarshipId, userId } })
        .catch((error: unknown) => {
          throw isUniqueViolation(error)
            ? new ConflictException("You have already applied.")
            : error;
        });
    return this.db.scholarshipApplication.findUniqueOrThrow({
      where: { scholarshipId_userId: { scholarshipId, userId } },
      select: { id: true, status: true, submittedAt: true },
    });
  }

  mine(userId: string) {
    return this.db.scholarshipApplication.findMany({
      where: { userId },
      select: {
        id: true,
        status: true,
        submittedAt: true,
        scholarship: { omit },
      },
      orderBy: { submittedAt: "desc" },
    });
  }

  async withdraw(userId: string, id: string) {
    const { count } = await this.db.scholarshipApplication.updateMany({
      where: { id, userId, status: { in: ["SUBMITTED", "SHORTLISTED"] } },
      data: { status: "WITHDRAWN" },
    });
    found(count || null, "Open application");
  }

  async applicants(
    scholarshipId: string,
    { page, limit, status }: ApplicantsQueryDto,
  ) {
    const where = {
      scholarshipId,
      status: status ?? { not: "WITHDRAWN" as const },
    };
    const [rows, total] = await Promise.all([
      this.db.scholarshipApplication.findMany({
        where,
        select: {
          id: true,
          status: true,
          statement: true,
          submittedAt: true,
          user: {
            select: { id: true, fullName: true, phone: true, email: true },
          },
        },
        orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
        ...paginate(page, limit),
      }),
      this.db.scholarshipApplication.count({ where }),
    ]);
    return new Paginated(rows, total, page, limit);
  }

  async decide(adminId: string, id: string, { status }: DecideScholarshipDto) {
    const { count } = await this.db.scholarshipApplication.updateMany({
      where: { id, status: { in: ["SUBMITTED", "SHORTLISTED"], not: status } },
      data: { status },
    });
    if (!count) {
      found(
        await this.db.scholarshipApplication.findUnique({ where: { id } }),
        "Application",
      );
      throw new ConflictException(
        "This application has changed. Reload the page to see it.",
      );
    }
    await this.record(adminId, status.toLowerCase(), id);
    return { id, status };
  }

  private async page(
    where: Prisma.ScholarshipWhereInput,
    { page, limit }: PageQueryDto,
  ) {
    const [rows, total] = await Promise.all([
      this.db.scholarship.findMany({
        where,
        omit,
        orderBy: [{ closesAt: { sort: "asc", nulls: "last" } }, { id: "asc" }],
        ...paginate(page, limit),
      }),
      this.db.scholarship.count({ where }),
    ]);
    return new Paginated(rows, total, page, limit);
  }

  private record(actorId: string, action: string, entityId: string) {
    return this.audit.record({
      actorId,
      action: `scholarship.${action}`,
      entity: "Scholarship",
      entityId,
    });
  }
}
