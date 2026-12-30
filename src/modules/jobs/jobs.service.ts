import {
  BadRequestException,
  ConflictException,
  Injectable,
} from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import type { PageQueryDto } from "../../common/dto/page-query.dto";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import { contains } from "../../common/utils/contains";
import { found } from "../../common/utils/found";
import { isUniqueViolation } from "../../common/utils/prisma-error";
import { EmployersService } from "../employers/employers.service";
import { PrismaService } from "../prisma/prisma.service";
import { skillIds } from "../skills/skill-ids";
import type {
  ApplyDto,
  CreateJobDto,
  DecideDto,
  ListJobsQueryDto,
  UpdateJobDto,
} from "./dto/job.dto";

const select = {
  id: true,
  title: true,
  category: true,
  type: true,
  location: true,
  payMin: true,
  payMax: true,
  payPeriod: true,
  description: true,
  requirements: true,
  openings: true,
  status: true,
  postedAt: true,
  closesAt: true,
  employer: { select: { id: true, name: true, verificationStatus: true } },
  skills: { select: { skill: { select: { name: true } } } },
} satisfies Prisma.JobSelect;

/** Closing dates pass without anyone editing the job, so the date decides too. */
const open = (): Prisma.JobWhereInput => ({
  status: "OPEN",
  OR: [{ closesAt: null }, { closesAt: { gt: new Date() } }],
  employer: { verificationStatus: { not: "REJECTED" } },
});

function toJob<T extends Prisma.JobGetPayload<{ select: typeof select }>>({
  employer: { verificationStatus, ...employer },
  skills,
  status,
  ...job
}: T) {
  const expired =
    status === "OPEN" && job.closesAt !== null && job.closesAt <= new Date();
  return {
    ...job,
    status: expired ? ("CLOSED" as const) : status,
    employer: { ...employer, verification: verificationStatus },
    skills: skills.map((s) => s.skill.name),
  };
}

@Injectable()
export class JobsService {
  constructor(
    private readonly db: PrismaService,
    private readonly employers: EmployersService,
  ) {}

  async list({ category, page, limit, ...query }: ListJobsQueryDto) {
    const where = {
      AND: [open(), this.matching(query), category ? { category } : {}],
    };
    const [rows, total] = await Promise.all([
      this.db.job.findMany({
        where,
        select,
        orderBy: [{ postedAt: "desc" }, { id: "asc" }],
        ...paginate(page, limit),
      }),
      this.db.job.count({ where }),
    ]);
    return new Paginated(rows.map(toJob), total, page, limit);
  }

  async filters(query: ListJobsQueryDto) {
    const [all, counts, locations] = await Promise.all([
      this.db.job.findMany({
        where: open(),
        distinct: ["category"],
        select: { category: true },
        orderBy: { category: "asc" },
      }),
      this.db.job.groupBy({
        by: ["category"],
        where: { AND: [open(), this.matching(query)] },
        _count: true,
      }),
      this.db.job.findMany({
        where: open(),
        distinct: ["location"],
        select: { location: true },
        orderBy: { location: "asc" },
      }),
    ]);
    return {
      categories: all.map(({ category }) => ({
        name: category,
        count: counts.find((c) => c.category === category)?._count ?? 0,
      })),
      locations: locations.map((l) => l.location),
    };
  }

  /** Closed jobs stay readable from old links. Drafts do not. */
  async one(id: string) {
    return toJob(
      found(
        await this.db.job.findFirst({
          where: {
            id,
            status: { not: "DRAFT" },
            employer: { verificationStatus: { not: "REJECTED" } },
          },
          select,
        }),
        "Job",
      ),
    );
  }

  async mine(userId: string) {
    const rows = await this.db.job.findMany({
      where: { employer: { members: { some: { userId } } } },
      select: {
        ...select,
        _count: {
          select: { applications: { where: { status: { not: "WITHDRAWN" } } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(({ _count, ...job }) => ({
      ...toJob(job),
      applications: _count.applications,
    }));
  }

  async create(userId: string, { skills = [], ...data }: CreateJobDto) {
    this.checkPay(data);
    const employerId = await this.employers.idFor(userId);
    const job = await this.db.$transaction(async (tx) => {
      const ids = await skillIds(tx, skills);
      return tx.job.create({
        data: {
          ...data,
          employerId,
          ...(data.status === "OPEN" && { postedAt: new Date() }),
          skills: { create: ids.map((skillId) => ({ skillId })) },
        },
        select,
      });
    });
    return toJob(job);
  }

  async update(userId: string, id: string, { skills, ...data }: UpdateJobDto) {
    const before = found(
      await this.db.job.findFirst({
        where: { id, employer: { members: { some: { userId } } } },
      }),
      "Job",
    );
    this.checkPay({
      payMin: before.payMin,
      payMax: before.payMax,
      ...JSON.parse(
        JSON.stringify({ payMin: data.payMin, payMax: data.payMax }),
      ),
    });
    const job = await this.db.$transaction(async (tx) => {
      if (skills) {
        const ids = await skillIds(tx, skills);
        await tx.jobSkill.deleteMany({ where: { jobId: id } });
        await tx.jobSkill.createMany({
          data: ids.map((skillId) => ({ jobId: id, skillId })),
        });
      }
      return tx.job.update({
        where: { id },
        data: {
          ...data,
          ...(data.status === "OPEN" &&
            !before.postedAt && { postedAt: new Date() }),
        },
        select,
      });
    });
    return toJob(job);
  }

  async apply(userId: string, jobId: string, dto: ApplyDto) {
    found(
      await this.db.job.findFirst({ where: { id: jobId, ...open() } }),
      "Open job",
    );
    const again = await this.db.jobApplication.updateMany({
      where: { jobId, userId, status: "WITHDRAWN" },
      data: { ...dto, status: "SUBMITTED", submittedAt: new Date() },
    });
    if (!again.count)
      await this.db.jobApplication
        .create({ data: { ...dto, jobId, userId } })
        .catch((error: unknown) => {
          throw isUniqueViolation(error)
            ? new ConflictException("You have already applied for this job.")
            : error;
        });
    return this.db.jobApplication.findUniqueOrThrow({
      where: { jobId_userId: { jobId, userId } },
      select: { id: true, status: true, submittedAt: true },
    });
  }

  async myApplications(userId: string) {
    const rows = await this.db.jobApplication.findMany({
      where: { userId },
      select: {
        id: true,
        status: true,
        submittedAt: true,
        updatedAt: true,
        job: { select },
      },
      orderBy: { submittedAt: "desc" },
    });
    return rows.map(({ job, ...row }) => ({ ...row, job: toJob(job) }));
  }

  async withdraw(userId: string, id: string) {
    const { count } = await this.db.jobApplication.updateMany({
      where: {
        id,
        userId,
        status: { in: ["SUBMITTED", "SHORTLISTED", "INTERVIEW"] },
      },
      data: { status: "WITHDRAWN" },
    });
    found(count || null, "Open application");
  }

  /** Applying shares the applicant's name, phone and email with the employer. */
  async applicants(
    userId: string,
    jobId: string,
    { page, limit }: PageQueryDto,
  ) {
    found(
      await this.db.job.findFirst({
        where: { id: jobId, employer: { members: { some: { userId } } } },
      }),
      "Job",
    );
    const where: Prisma.JobApplicationWhereInput = {
      jobId,
      status: { not: "WITHDRAWN" },
    };
    const [rows, total] = await Promise.all([
      this.db.jobApplication.findMany({
        where,
        select: {
          id: true,
          status: true,
          coverNote: true,
          submittedAt: true,
          user: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              email: true,
              verificationStatus: true,
              workerProfile: {
                select: { occupation: true, yearsExperience: true },
              },
              professionalProfile: {
                select: { occupation: true, yearsExperience: true },
              },
            },
          },
        },
        orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
        ...paginate(page, limit),
      }),
      this.db.jobApplication.count({ where }),
    ]);
    return new Paginated(
      rows.map(
        ({
          user: {
            workerProfile,
            professionalProfile,
            verificationStatus,
            ...person
          },
          ...row
        }) => ({
          ...row,
          person: {
            ...person,
            verification: verificationStatus,
            ...(workerProfile ?? professionalProfile),
          },
        }),
      ),
      total,
      page,
      limit,
    );
  }

  async decide(userId: string, id: string, { status }: DecideDto) {
    const { count } = await this.db.jobApplication.updateMany({
      where: {
        id,
        status: { not: "WITHDRAWN" },
        job: { employer: { members: { some: { userId } } } },
      },
      data: { status },
    });
    found(count || null, "Application");
    return { id, status };
  }

  private checkPay({
    payMin,
    payMax,
  }: {
    payMin?: number | null;
    payMax?: number | null;
  }) {
    if (payMin != null && payMax != null && payMax < payMin)
      throw new BadRequestException(["payMax must not be less than payMin"]);
  }

  private matching({
    q,
    location,
    type,
  }: Pick<ListJobsQueryDto, "q" | "location" | "type">): Prisma.JobWhereInput {
    return {
      ...(location && { location }),
      ...(type && { type }),
      ...(q && {
        OR: [
          { title: contains(q) },
          { employer: { name: contains(q) } },
          { skills: { some: { skill: { name: contains(q) } } } },
        ],
      }),
    };
  }
}
