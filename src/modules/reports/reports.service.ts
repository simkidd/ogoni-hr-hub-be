import { Injectable } from "@nestjs/common";
import type { AuthUser } from "../../common/types/auth-user.type";
import { dayRange } from "../../common/utils/day-range";
import { Prisma } from "../../generated/prisma/client";
import { toHub } from "../enquiries/enquiries.service";
import { PrismaService } from "../prisma/prisma.service";
import { STAFF_ROLES } from "../roles/roles.constants";
import type { ReportQueryDto } from "./dto/report.dto";

const members: Prisma.UserWhereInput = {
  roles: { none: { role: { name: { in: STAFF_ROLES } } } },
};

/** The same rule as `members`, for the queries below. */
const isMember = Prisma.sql`NOT EXISTS (
  SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur."roleId"
  WHERE ur."userId" = u.id AND r.name IN (${Prisma.join(STAFF_ROLES)}))`;

interface Filter {
  range?: ReturnType<typeof dayRange>;
  lga?: string | null;
}
/** Applications for a course or a scholarship that still need a decision. */
const undecided = {
  status: { in: ["SUBMITTED", "SHORTLISTED"] },
} satisfies Prisma.TrainingApplicationWhereInput &
  Prisma.ScholarshipApplicationWhereInput;
const inArea = (lga?: string | null) =>
  lga ? { community: { lga: { name: lga } } } : {};

const MOST_MONTHS = 12;
const USUAL_MONTHS = 6;
const today = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
/** The first day of the month that is `back` months before the month of `day`. */
const monthStart = (day: string, back = 0) => {
  const [year, month] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 - back, 1))
    .toISOString()
    .slice(0, 10);
};

@Injectable()
export class ReportsService {
  constructor(private readonly db: PrismaService) {}

  async totals({ range, lga }: Filter = {}) {
    const joined = { ...members, ...inArea(lga), createdAt: range };
    const [people, verified, businesses, openJobs] = await Promise.all([
      this.db.user.count({ where: joined }),
      this.db.user.count({
        where: { ...joined, verificationStatus: "VERIFIED" },
      }),
      this.db.business.count({
        where: {
          ...inArea(lga),
          createdAt: range,
          verificationStatus: { not: "REJECTED" },
        },
      }),
      this.db.job.count({
        where: {
          status: "OPEN",
          OR: [{ closesAt: null }, { closesAt: { gt: new Date() } }],
        },
      }),
    ]);
    return { people, verified, businesses, openJobs };
  }

  async waiting({ roles }: AuthUser) {
    const admin = roles.includes("ADMIN");
    const [
      verifications,
      applications,
      possibleDuplicates,
      training,
      scholarships,
      messages,
    ] = await Promise.all([
      admin || roles.includes("VERIFICATION_OFFICER")
        ? this.pendingChecks()
        : null,
      admin || roles.includes("FUNDING_REVIEWER")
        ? this.applicationsByStatus()
        : null,
      admin
        ? this.db.summitRecord.count({
            where: { status: "POSSIBLE_DUPLICATE" },
          })
        : null,
      admin ? this.db.trainingApplication.count({ where: undecided }) : null,
      admin ? this.db.scholarshipApplication.count({ where: undecided }) : null,
      admin
        ? this.db.enquiry.count({ where: { ...toHub, status: "NEW" } })
        : null,
    ]);
    return {
      verifications,
      applications,
      possibleDuplicates,
      training,
      scholarships,
      messages,
    };
  }

  private async pendingChecks(lga?: string | null) {
    const count = (where: Prisma.VerificationWhereInput) =>
      this.db.verification.count({ where: { status: "PENDING", ...where } });
    const [person, business, employer] = await Promise.all([
      count(lga ? { user: { is: inArea(lga) } } : { userId: { not: null } }),
      count(
        lga ? { business: { is: inArea(lga) } } : { businessId: { not: null } },
      ),
      // Employers have no LGA.
      lga ? null : count({ employerId: { not: null } }),
    ]);
    return { person, business, employer };
  }

  private async applicationsByStatus({ range, lga }: Filter = {}) {
    const rows = await this.db.fundingApplication.groupBy({
      by: ["status"],
      where: {
        status: { not: "DRAFT" },
        submittedAt: range,
        ...(lga && { business: inArea(lga) }),
      },
      _count: true,
    });
    const counts = {
      SUBMITTED: 0,
      UNDER_REVIEW: 0,
      SHORTLISTED: 0,
      APPROVED: 0,
      REJECTED: 0,
    };
    for (const { status, _count } of rows)
      if (status !== "DRAFT") counts[status] = _count;
    return counts;
  }

  async summary({ from, to, lga }: ReportQueryDto) {
    const range = dayRange(from, to);
    const filter = { range, lga };
    const joined = Prisma.sql`${isMember}
      ${range?.gte ? Prisma.sql`AND u."createdAt" >= ${range.gte.toISOString()}::timestamp` : Prisma.empty}
      ${range?.lt ? Prisma.sql`AND u."createdAt" < ${range.lt.toISOString()}::timestamp` : Prisma.empty}`;
    const [totals, checks, applications, funding, byRole, byLga, byMonth] =
      await Promise.all([
        this.totals(filter),
        this.pendingChecks(lga),
        this.applicationsByStatus(filter),
        this.db.fundingApplication.aggregate({
          where: {
            status: "APPROVED",
            ...(lga && { business: inArea(lga) }),
            // Counts from the day it was approved, not the day it was sent.
            ...(range && {
              history: { some: { status: "APPROVED", createdAt: range } },
            }),
          },
          _sum: { amountRequested: true },
          _count: true,
        }),
        this.db.role.findMany({
          where: { name: { notIn: STAFF_ROLES } },
          select: {
            name: true,
            _count: {
              select: {
                users: {
                  where: { user: { ...inArea(lga), createdAt: range } },
                },
              },
            },
          },
          orderBy: { name: "asc" },
        }),
        this.db.$queryRaw<{ lga: string; count: number }[]>`
        SELECT l.name AS lga, count(u.id)::int AS count
        FROM lgas l LEFT JOIN communities c ON c."lgaId" = l.id LEFT JOIN users u ON u."communityId" = c.id AND ${joined}
        ${lga ? Prisma.sql`WHERE l.name = ${lga}` : Prisma.empty}
        GROUP BY l.name ORDER BY l.name`,
        this.joinedByMonth(from, to, lga, joined),
      ]);
    return {
      ...totals,
      waitingForVerification:
        checks.person + checks.business + (checks.employer ?? 0),
      checks,
      applications,
      fundingApproved: funding._sum.amountRequested ?? 0,
      applicationsApproved: funding._count,
      byRole: byRole.map(({ name, _count }) => ({
        role: name,
        count: _count.users,
      })),
      byLga,
      registrationsByMonth: byMonth,
    };
  }

  /** The months from `from` to `to`, but only the latest twelve. Without `from`, the latest six. */
  private joinedByMonth(
    from: string | null | undefined,
    to: string | null | undefined,
    lga: string | null | undefined,
    joined: Prisma.Sql,
  ) {
    const now = today();
    const last = to && to < now ? to : now;
    const earliest = monthStart(last, (from ? MOST_MONTHS : USUAL_MONTHS) - 1);
    const first = from && from > earliest ? monthStart(from) : earliest;
    const area = lga
      ? Prisma.sql`AND u."communityId" IN (SELECT c.id FROM communities c JOIN lgas l ON l.id = c."lgaId" WHERE l.name = ${lga})`
      : Prisma.empty;
    // Months are counted in Nigerian time, one hour ahead of UTC.
    return this.db.$queryRaw<{ month: string; count: number }[]>`
      SELECT to_char(m, 'YYYY-MM') AS month, count(u.id)::int AS count
      FROM generate_series(${first}::timestamp, ${monthStart(last)}::timestamp, interval '1 month') m
      LEFT JOIN users u ON date_trunc('month', u."createdAt" + interval '1 hour') = m AND ${joined} ${area}
      GROUP BY m ORDER BY m`;
  }
}
