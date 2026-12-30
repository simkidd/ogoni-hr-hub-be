import { ForbiddenException, Injectable } from "@nestjs/common";
import type { UserStatus } from "../../generated/prisma/client";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import { safeUser } from "../../common/utils/safe-user";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";

const PAGE_SIZE = 25;

@Injectable()
export class UsersService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
  ) {}
  async list(page: number) {
    const [users, total] = await Promise.all([
      this.db.user.findMany({
        select: safeUser,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...paginate(page, PAGE_SIZE),
      }),
      this.db.user.count(),
    ]);
    return new Paginated(users, total, page, PAGE_SIZE);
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
