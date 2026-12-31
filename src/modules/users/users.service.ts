import { ForbiddenException, Injectable } from "@nestjs/common";
import type { Prisma, UserStatus } from "../../generated/prisma/client";
import { Paginated } from "../../common/types/api-response.type";
import { contains } from "../../common/utils/contains";
import { paginate } from "../../common/utils/paginate";
import { safeUser } from "../../common/utils/safe-user";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { STAFF_ROLES } from "../roles/roles.constants";
import type { ListUsersQueryDto } from "./dto/list-users-query.dto";

@Injectable()
export class UsersService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
  ) {}
  async list({ q, group, role, page, limit }: ListUsersQueryDto) {
    const staff = { some: { role: { name: { in: STAFF_ROLES } } } };
    const where: Prisma.UserWhereInput = {
      AND: [
        group ? { [group === "STAFF" ? "AND" : "NOT"]: { roles: staff } } : {},
        role ? { roles: { some: { role: { name: role } } } } : {},
        q
          ? {
              OR: [
                { fullName: contains(q) },
                { email: contains(q) },
                { phone: contains(q.replace(/^0/, "")) },
              ],
            }
          : {},
      ],
    };
    const [users, total] = await Promise.all([
      this.db.user.findMany({
        where,
        select: {
          ...safeUser,
          roles: { select: { role: { select: { name: true } } } },
          centres: { select: { centre: { select: { id: true, name: true } } } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...paginate(page, limit),
      }),
      this.db.user.count({ where }),
    ]);
    return new Paginated(
      users.map(({ roles, centres, ...user }) => ({
        ...user,
        roles: roles.map((r) => r.role.name),
        centres: centres.map((c) => c.centre),
      })),
      total,
      page,
      limit,
    );
  }

  async setStatus(adminId: string, id: string, status: UserStatus) {
    if (id === adminId)
      throw new ForbiddenException("You cannot suspend your own account.");
    return this.db.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: { status },
        select: safeUser,
      });
      if (status === "SUSPENDED")
        await tx.refreshToken.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      await this.audit.record(
        {
          actorId: adminId,
          action: `user.${status.toLowerCase()}`,
          entity: "User",
          entityId: id,
        },
        tx,
      );
      return user;
    });
  }
}
