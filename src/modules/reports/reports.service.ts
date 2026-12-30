import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { STAFF_ROLES } from "../roles/roles.constants";

const members: Prisma.UserWhereInput = {
  roles: { none: { role: { name: { in: STAFF_ROLES } } } },
};

@Injectable()
export class ReportsService {
  constructor(private readonly db: PrismaService) {}

  async totals() {
    const [people, verified, businesses, openJobs] = await Promise.all([
      this.db.user.count({ where: members }),
      this.db.user.count({
        where: { ...members, verificationStatus: "VERIFIED" },
      }),
      this.db.business.count({
        where: { verificationStatus: { not: "REJECTED" } },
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

  async summary() {
    const [totals, waiting, funding, byRole, byLga, byMonth] =
      await Promise.all([
        this.totals(),
        this.db.verification.count({ where: { status: "PENDING" } }),
        this.db.fundingApplication.aggregate({
          where: { status: "APPROVED" },
          _sum: { amountRequested: true },
          _count: true,
        }),
        this.db.role.findMany({
          where: { name: { notIn: STAFF_ROLES } },
          select: { name: true, _count: { select: { users: true } } },
          orderBy: { name: "asc" },
        }),
        this.db.$queryRaw<{ lga: string; count: number }[]>`
        SELECT l.name AS lga, count(u.id)::int AS count
        FROM lgas l LEFT JOIN communities c ON c."lgaId" = l.id LEFT JOIN users u ON u."communityId" = c.id
        GROUP BY l.name ORDER BY l.name`,
        this.db.$queryRaw<{ month: string; count: number }[]>`
        SELECT to_char(m, 'YYYY-MM') AS month, count(u.id)::int AS count
        FROM generate_series(date_trunc('month', now() AT TIME ZONE 'UTC') - interval '5 months', date_trunc('month', now() AT TIME ZONE 'UTC'), interval '1 month') m
        LEFT JOIN users u ON date_trunc('month', u."createdAt") = m
        GROUP BY m ORDER BY m`,
      ]);
    return {
      ...totals,
      waitingForVerification: waiting,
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
}
