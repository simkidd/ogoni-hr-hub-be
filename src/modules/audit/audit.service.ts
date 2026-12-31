import { Injectable } from "@nestjs/common";
import { Paginated } from "../../common/types/api-response.type";
import { dayRange } from "../../common/utils/day-range";
import { paginate } from "../../common/utils/paginate";
import type { ListAuditQueryDto } from "./dto/audit.dto";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";

export interface AuditEntry {
  /** The user who did it. Leave out for system actions. */
  actorId?: string;
  /** For example "auth.login". */
  action: string;
  /** Model name, for example "User". */
  entity: string;
  entityId?: string;
  /** Never put passwords, tokens or full documents here. */
  metadata?: Prisma.InputJsonValue;
}

@Injectable()
export class AuditService {
  constructor(private readonly db: PrismaService) {}

  /** Pass the transaction when the entry must be saved together with the change. */
  async record(entry: AuditEntry, db: Prisma.TransactionClient = this.db) {
    await db.auditLog.create({ data: entry });
  }

  async list({ page, limit, action, actorId, from, to }: ListAuditQueryDto) {
    const where: Prisma.AuditLogWhereInput = {
      ...(action && { action: { startsWith: action } }),
      ...(actorId && { actorId }),
      createdAt: dayRange(from, to),
    };
    const [rows, total] = await Promise.all([
      this.db.auditLog.findMany({
        where,
        include: { actor: { select: { id: true, fullName: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...paginate(page, limit),
      }),
      this.db.auditLog.count({ where }),
    ]);
    return new Paginated(
      rows.map(({ actorId: _, ...row }) => row),
      total,
      page,
      limit,
    );
  }
}
