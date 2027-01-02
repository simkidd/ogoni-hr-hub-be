import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from "@nestjs/common";
import {
  JobApplicationStatus,
  type Prisma,
} from "../../generated/prisma/client";
import type { PageQueryDto } from "../../common/dto/page-query.dto";
import { Paginated } from "../../common/types/api-response.type";
import { bestMatches, inOrder } from "../../common/utils/best-matches";
import { paginate } from "../../common/utils/paginate";
import { placeSelect, toPlace } from "../../common/utils/place";
import { contains } from "../../common/utils/contains";
import { found } from "../../common/utils/found";
import { isUniqueViolation } from "../../common/utils/prisma-error";
import { startOfDay } from "../../common/utils/start-of-day";
import { EmployersService } from "../employers/employers.service";
import { MailService } from "../mail/mail.service";
import { PrismaService } from "../prisma/prisma.service";
import { skillIds } from "../skills/skill-ids";
import type {
  ApplyDto,
  CreateJobDto,
  DecideDto,
  ListApplicantsQueryDto,
  ListJobsQueryDto,
  UpdateJobDto,
} from "./dto/job.dto";
import { openJob } from "./open-job";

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

/** What an employer sees of a person who applied. */
const workDetails = {
  select: {
    occupation: true,
    yearsExperience: true,
    education: true,
    certification: true,
    workHistory: true,
    bio: true,
    employmentPreference: true,
    availability: true,
  },
} as const;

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
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly db: PrismaService,
    private readonly employers: EmployersService,
    private readonly mail: MailService,
  ) {}

  async list({ category, page, limit, ...query }: ListJobsQueryDto) {
    const where = {
      AND: [openJob(), this.matching(query), category ? { category } : {}],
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
        where: openJob(),
        distinct: ["category"],
        select: { category: true },
        orderBy: { category: "asc" },
      }),
      this.db.job.groupBy({
        by: ["category"],
        where: { AND: [openJob(), this.matching(query)] },
        _count: true,
      }),
      this.db.job.findMany({
        where: openJob(),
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

  /** Open jobs that ask for at least one of this person's skills, leaving out those they applied for. */
  async matches(userId: string, { page, limit }: PageQueryDto) {
    const shared = { skill: { users: { some: { userId } } } };
    const [rows, mine] = await Promise.all([
      this.db.job.findMany({
        where: {
          ...openJob(),
          skills: { some: shared },
          applications: { none: { userId, status: { not: "WITHDRAWN" } } },
        },
        select: {
          id: true,
          _count: { select: { skills: { where: shared } } },
        },
        orderBy: [{ postedAt: "desc" }, { id: "asc" }],
      }),
      this.db.skill.findMany({ where: { users: { some: { userId } } } }),
    ]);
    const ids = bestMatches(rows, page, limit);
    const jobs = await this.db.job.findMany({
      where: { id: { in: ids } },
      select,
    });
    const known = new Set(mine.map((s) => s.name));
    return new Paginated(
      inOrder(ids, jobs.map(toJob)).map((job) => ({
        ...job,
        matchingSkills: job.skills.filter((s) => known.has(s)),
      })),
      rows.length,
      page,
      limit,
    );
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
    const where = { employer: { members: { some: { userId } } } };
    const statuses = Object.values(JobApplicationStatus).filter(
      (status) => status !== "WITHDRAWN",
    );
    const [rows, counts] = await Promise.all([
      this.db.job.findMany({ where, select, orderBy: { createdAt: "desc" } }),
      this.db.jobApplication.groupBy({
        by: ["jobId", "status"],
        where: { job: where, status: { in: statuses } },
        _count: true,
      }),
    ]);
    return rows.map((job) => {
      const own = counts.filter((c) => c.jobId === job.id);
      return {
        ...toJob(job),
        applications: own.reduce((sum, c) => sum + c._count, 0),
        applicationsByStatus: Object.fromEntries(
          statuses.map((status) => [
            status,
            own.find((c) => c.status === status)?._count ?? 0,
          ]),
        ),
      };
    });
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
      await this.db.job.findFirst({ where: { id: jobId, ...openJob() } }),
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
    const application = await this.db.jobApplication.findUniqueOrThrow({
      where: { jobId_userId: { jobId, userId } },
      select: { id: true, status: true, submittedAt: true },
    });
    // Not for someone who withdrew and applies again: the employer already knows of them.
    // Not awaited, so the applicant does not wait for the email.
    if (!again.count)
      void this.tell(application.id).catch((error: Error) =>
        this.logger.error(`No job application email sent. ${error.message}`),
      );
    return application;
  }

  /** Emails the people of the company about the first application of the day for a job. */
  private async tell(id: string) {
    const { jobId, submittedAt, user, job } =
      await this.db.jobApplication.findUniqueOrThrow({
        where: { id },
        select: {
          jobId: true,
          submittedAt: true,
          user: { select: { fullName: true } },
          job: {
            select: {
              title: true,
              employer: {
                select: {
                  members: {
                    where: { user: { status: "ACTIVE" } },
                    select: {
                      user: { select: { email: true, fullName: true } },
                    },
                  },
                },
              },
            },
          },
        },
      });
    const alreadyTold = await this.db.jobApplication.count({
      where: { jobId, submittedAt: { gte: startOfDay(), lt: submittedAt } },
    });
    if (alreadyTold) return;
    await Promise.all(
      job.employer.members.map(({ user: { email, fullName } }) =>
        this.mail.send({
          to: email,
          subject: `New application for ${job.title}`,
          lines: [
            `Hello ${fullName},`,
            `${user.fullName} applied for your job, ${job.title}.`,
            "We email you once a day for each job. Your dashboard shows everyone who applied.",
          ],
          action: {
            label: "See the applicants",
            url: this.mail.siteUrl("/login", { next: "/employer/applicants" }),
          },
        }),
      ),
    );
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

  async applicantsOf(userId: string, jobId: string, page: PageQueryDto) {
    found(
      await this.db.job.findFirst({
        where: { id: jobId, employer: { members: { some: { userId } } } },
      }),
      "Job",
    );
    return this.applicants(userId, { ...page, jobId });
  }

  /** Applying shares the applicant's contact and work details with the employer. */
  async applicants(
    userId: string,
    { jobId, status, q, page, limit }: ListApplicantsQueryDto,
  ) {
    const where: Prisma.JobApplicationWhereInput = {
      jobId,
      status: status ?? { not: "WITHDRAWN" },
      job: { employer: { members: { some: { userId } } } },
      ...(q && {
        user: {
          OR: [
            { fullName: contains(q) },
            { skills: { some: { skill: { name: contains(q) } } } },
          ],
        },
      }),
    };
    const [rows, total] = await Promise.all([
      this.db.jobApplication.findMany({
        where,
        select: {
          id: true,
          status: true,
          coverNote: true,
          submittedAt: true,
          job: { select: { id: true, title: true } },
          user: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              email: true,
              verificationStatus: true,
              community: placeSelect,
              skills: {
                select: { skill: { select: { name: true } } },
                orderBy: { skill: { name: "asc" } },
              },
              workerProfile: workDetails,
              professionalProfile: workDetails,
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
            community,
            skills,
            ...person
          },
          ...row
        }) => ({
          ...row,
          person: {
            ...person,
            verification: verificationStatus,
            ...toPlace(community),
            skills: skills.map((s) => s.skill.name),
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
