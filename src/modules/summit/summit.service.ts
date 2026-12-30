import { randomUUID } from "crypto";
import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import { contains } from "../../common/utils/contains";
import { found } from "../../common/utils/found";
import { normalizeEmail } from "../../common/utils/normalize-email";
import { normalizeName } from "../../common/utils/normalize-name";
import { normalizePhone } from "../../common/utils/normalize-phone";
import { placeSelect, toPlace } from "../../common/utils/place";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import type {
  ClassifyDto,
  ImportSummitDto,
  ListSummitQueryDto,
  ResolveDuplicateDto,
} from "./dto/summit.dto";

const select = {
  id: true,
  fullName: true,
  phone: true,
  email: true,
  occupation: true,
  category: true,
  status: true,
  createdAt: true,
  lga: { select: { name: true } },
  community: { select: { name: true } },
  duplicateOf: {
    select: { id: true, fullName: true, phone: true, occupation: true },
  },
  matchedUser: {
    select: { id: true, fullName: true, phone: true, community: placeSelect },
  },
} satisfies Prisma.SummitRecordSelect;

const shape = ({
  lga,
  community,
  matchedUser,
  ...row
}: Prisma.SummitRecordGetPayload<{ select: typeof select }>) => ({
  ...row,
  lga: lga?.name ?? null,
  community: community?.name ?? null,
  matchedPerson: matchedUser && {
    id: matchedUser.id,
    fullName: matchedUser.fullName,
    phone: matchedUser.phone,
    ...toPlace(matchedUser.community),
  },
});

/** Digits only, so "0803 000 0000" and "+2348030000000" match. Unusable numbers are kept as written. */
const cleanPhone = (phone: string) => {
  const digits = phone
    .replace(/[^\d+]/g, "")
    .replace(/^234(?=\d{10}$)/, "+234");
  const normal = normalizePhone(digits);
  return /^\+234\d{10}$/.test(normal) ? normal : phone;
};

@Injectable()
export class SummitService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list({ q, status, category, lga, page, limit }: ListSummitQueryDto) {
    const where: Prisma.SummitRecordWhereInput = {
      ...(status && { status }),
      ...(category && { category }),
      ...(lga && { lga: { name: lga } }),
      ...(q && {
        OR: [
          { fullName: contains(q) },
          { phone: contains(q.replace(/^0/, "")) },
        ],
      }),
    };
    const [rows, total] = await Promise.all([
      this.db.summitRecord.findMany({
        where,
        select,
        orderBy: [{ createdAt: "desc" }, { rowNumber: "asc" }, { id: "asc" }],
        ...paginate(page, limit),
      }),
      this.db.summitRecord.count({ where }),
    ]);
    return new Paginated(rows.map(shape), total, page, limit);
  }

  async summary() {
    const [total, byStatus, byCategory] = await Promise.all([
      this.db.summitRecord.count(),
      this.db.summitRecord.groupBy({ by: ["status"], _count: true }),
      this.db.summitRecord.groupBy({ by: ["category"], _count: true }),
    ]);
    return {
      total,
      byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count])),
      byCategory: Object.fromEntries(
        byCategory.map((c) => [c.category, c._count]),
      ),
    };
  }

  async import(adminId: string, { sourceFile, rows }: ImportSummitDto) {
    const lgas = await this.db.lga.findMany({ include: { communities: true } });
    const same = (a: string, b?: string | null) =>
      a.toLowerCase() === b?.toLowerCase();
    const cleaned = rows.map(
      ({ lga, community, phone, email, fullName, ...row }) => {
        const foundLga = lgas.find((l) => same(l.name, lga));
        return {
          ...row,
          sourceFile,
          importedById: adminId,
          fullName: normalizeName(fullName),
          phone: phone ? cleanPhone(phone) : null,
          email: email ? normalizeEmail(email) : null,
          lgaId: foundLga?.id,
          communityId: foundLga?.communities.find((c) =>
            same(c.name, community),
          )?.id,
        };
      },
    );
    const phones = cleaned.flatMap((r) => r.phone ?? []);
    const added = await this.db.$transaction(async (tx) => {
      // One import at a time, so two cannot miss each other's duplicates.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(4180)::text`;
      const [users, records] = await Promise.all([
        tx.user.findMany({
          where: { phone: { in: phones } },
          select: { id: true, phone: true },
        }),
        tx.summitRecord.findMany({
          where: { phone: { in: phones }, status: { not: "MERGED" } },
          select: { id: true, phone: true, sourceFile: true, rowNumber: true },
          orderBy: { createdAt: "asc" },
        }),
      ]);
      const seen = new Map(
        records.map((r) => [r.phone, r.id] as const).reverse(),
      );
      const known = new Set(
        (
          await tx.summitRecord.findMany({
            where: {
              sourceFile,
              rowNumber: { in: rows.map((r) => r.rowNumber) },
            },
            select: { rowNumber: true },
          })
        ).map((r) => r.rowNumber),
      );
      const data = cleaned
        .filter((r) => !known.has(r.rowNumber))
        .map((row) => {
          const id = randomUUID();
          const matchedUserId = users.find((u) => u.phone === row.phone)?.id;
          const duplicateOfId = row.phone ? seen.get(row.phone) : undefined;
          if (row.phone && !duplicateOfId) seen.set(row.phone, id);
          const status =
            matchedUserId || duplicateOfId
              ? ("POSSIBLE_DUPLICATE" as const)
              : row.phone && row.lgaId
                ? ("NEW" as const)
                : ("INCOMPLETE" as const);
          return { ...row, id, matchedUserId, duplicateOfId, status };
        });
      const { count } = await tx.summitRecord.createMany({
        data,
        skipDuplicates: true,
      });
      await this.audit.record(
        {
          actorId: adminId,
          action: "summit.import",
          entity: "SummitRecord",
          metadata: { sourceFile, rows: count },
        },
        tx,
      );
      return {
        count,
        duplicates: data.filter((d) => d.status === "POSSIBLE_DUPLICATE")
          .length,
        incomplete: data.filter((d) => d.status === "INCOMPLETE").length,
      };
    });
    return {
      imported: added.count,
      alreadyImported: rows.length - added.count,
      possibleDuplicates: added.duplicates,
      incomplete: added.incomplete,
    };
  }

  async classify(id: string, dto: ClassifyDto) {
    return shape(
      await this.db.summitRecord.update({ where: { id }, data: dto, select }),
    );
  }

  async resolve(adminId: string, id: string, { action }: ResolveDuplicateDto) {
    const { count } = await this.db.summitRecord.updateMany({
      where: { id, status: "POSSIBLE_DUPLICATE" },
      data:
        action === "MERGE"
          ? { status: "MERGED" }
          : { status: "NEW", duplicateOfId: null, matchedUserId: null },
    });
    found(count || null, "Possible duplicate");
    await this.audit.record({
      actorId: adminId,
      action: `summit.${action.toLowerCase()}`,
      entity: "SummitRecord",
      entityId: id,
    });
    return shape(
      await this.db.summitRecord.findUniqueOrThrow({ where: { id }, select }),
    );
  }
}
