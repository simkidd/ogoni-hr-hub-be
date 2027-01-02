import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import type { AuthUser } from "../../common/types/auth-user.type";
import { contains } from "../../common/utils/contains";
import { found } from "../../common/utils/found";
import { placeSelect, toPlace } from "../../common/utils/place";
import {
  contactSelect,
  lastReviewSelect,
  reviewSelects,
} from "../../common/utils/review-selects";
import { AuditService } from "../audit/audit.service";
import { CentresService } from "../centres/centres.service";
import { PrismaService } from "../prisma/prisma.service";
import { VerificationsService } from "../verifications/verifications.service";
import type {
  CreateBusinessDto,
  ListBusinessesQueryDto,
  ManageBusinessesQueryDto,
  RegisterBusinessDto,
  UpdateBusinessDto,
} from "./dto/business.dto";

const select = {
  id: true,
  name: true,
  category: true,
  description: true,
  products: true,
  yearsOperating: true,
  employeeCount: true,
  verificationStatus: true,
  createdAt: true,
  community: placeSelect,
} satisfies Prisma.BusinessSelect;
const ownSelect = {
  ...select,
  communityId: true,
  mainChallenge: true,
  fundingInterests: true,
  isPublic: true,
  _count: { select: { enquiries: true } },
  verifications: lastReviewSelect,
} satisfies Prisma.BusinessSelect;

/** Shown to everyone: the owner chose to be listed and an officer has not rejected it. */
const listed: Prisma.BusinessWhereInput = {
  isPublic: true,
  verificationStatus: { not: "REJECTED" },
  owner: { status: "ACTIVE" },
};

const shape = <T extends Prisma.BusinessGetPayload<{ select: typeof select }>>({
  community,
  verificationStatus,
  createdAt,
  ...rest
}: T) => ({
  ...rest,
  ...toPlace(community),
  verification: verificationStatus,
  registeredAt: createdAt,
});
const shapeOwn = ({
  _count,
  verifications,
  ...row
}: Prisma.BusinessGetPayload<{ select: typeof ownSelect }>) => ({
  ...shape(row),
  enquiries: _count.enquiries,
  lastReview: verifications[0] ?? null,
});

@Injectable()
export class BusinessesService {
  constructor(
    private readonly db: PrismaService,
    private readonly verifications: VerificationsService,
    private readonly centres: CentresService,
    private readonly audit: AuditService,
  ) {}

  async list(query: ListBusinessesQueryDto) {
    const where = { AND: [listed, this.matching(query)] };
    const [rows, total] = await Promise.all([
      this.db.business.findMany({
        where,
        select,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        ...paginate(query.page, query.limit),
      }),
      this.db.business.count({ where }),
    ]);
    return new Paginated(rows.map(shape), total, query.page, query.limit);
  }

  async one(id: string) {
    return shape(
      found(
        await this.db.business.findFirst({ where: { id, ...listed }, select }),
        "Business",
      ),
    );
  }

  async filters() {
    const [categories, places] = await Promise.all([
      this.db.business.findMany({
        where: listed,
        distinct: ["category"],
        select: { category: true },
        orderBy: { category: "asc" },
      }),
      this.db.community.findMany({
        where: { businesses: { some: listed } },
        ...placeSelect,
        orderBy: { name: "asc" },
      }),
    ]);
    return {
      categories: categories.map((c) => c.category),
      communities: places.map((p) => ({ name: p.name, lga: p.lga.name })),
    };
  }

  async mine(ownerId: string) {
    return (
      await this.db.business.findMany({
        where: { ownerId },
        select: ownSelect,
        orderBy: { createdAt: "asc" },
      })
    ).map(shapeOwn);
  }

  async manage(
    user: AuthUser,
    { verification, ...query }: ManageBusinessesQueryDto,
  ) {
    const where: Prisma.BusinessWhereInput = {
      AND: [
        this.matching(query),
        verification ? { verificationStatus: verification } : {},
        this.visibleTo(user),
      ],
    };
    const [rows, total] = await Promise.all([
      this.db.business.findMany({
        where,
        select: { ...select, owner: { select: { id: true, fullName: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...paginate(query.page, query.limit),
      }),
      this.db.business.count({ where }),
    ]);
    return new Paginated(rows.map(shape), total, query.page, query.limit);
  }

  /** Everything an officer needs to check one business. */
  async manageOne(user: AuthUser, id: string) {
    const { owner, ...business } = shape(
      found(
        await this.db.business.findFirst({
          where: { AND: [{ id }, this.visibleTo(user)] },
          select: {
            ...select,
            mainChallenge: true,
            owner: contactSelect,
            registeredBy: { select: { id: true, fullName: true } },
            registeredCentre: { select: { id: true, name: true } },
            ...reviewSelects,
          },
        }),
        "Business",
      ),
    );
    return { ...business, contact: owner };
  }

  private visibleTo({ id, roles }: AuthUser): Prisma.BusinessWhereInput {
    return roles.includes("ADMIN") || roles.includes("VERIFICATION_OFFICER")
      ? {}
      : { registeredCentre: { officers: { some: { userId: id } } } };
  }

  create(ownerId: string, dto: CreateBusinessDto) {
    return this.save({ ...dto, ownerId });
  }

  async register(
    user: AuthUser,
    { centreId, ownerId, ...dto }: RegisterBusinessDto,
  ) {
    await this.centres.assertCanRegisterAt(user, centreId);
    const owner = await this.db.user.findFirst({
      where: {
        id: ownerId,
        roles: { some: { role: { name: "ENTREPRENEUR" } } },
        ...(!user.roles.includes("ADMIN") && {
          registeredCentre: { officers: { some: { userId: user.id } } },
        }),
      },
    });
    found(owner, "Owner");
    const business = await this.save({
      ...dto,
      ownerId,
      registeredById: user.id,
      registeredCentreId: centreId,
    });
    await this.audit.record({
      actorId: user.id,
      action: "business.register",
      entity: "Business",
      entityId: business.id,
      metadata: { centreId },
    });
    return business;
  }

  async update(ownerId: string, id: string, dto: UpdateBusinessDto) {
    const before = found(
      await this.db.business.findFirst({ where: { id, ownerId } }),
      "Business",
    );
    await this.db.$transaction(async (tx) => {
      await tx.business.update({ where: { id }, data: dto });
      // An officer checked the old name, so a new one needs a new check.
      await this.verifications.request(
        tx,
        { businessId: id },
        dto.name !== undefined && dto.name !== before.name,
      );
    });
    return this.own(id);
  }

  private async save(data: Prisma.BusinessUncheckedCreateInput) {
    const { id } = await this.db.$transaction(async (tx) => {
      const business = await tx.business.create({ data });
      await this.verifications.request(tx, { businessId: business.id }, true);
      return business;
    });
    return this.own(id);
  }

  private async own(id: string) {
    return shapeOwn(
      await this.db.business.findUniqueOrThrow({
        where: { id },
        select: ownSelect,
      }),
    );
  }

  private matching({
    q,
    category,
    lga,
    community,
  }: ListBusinessesQueryDto): Prisma.BusinessWhereInput {
    return {
      ...(category && { category }),
      ...((lga || community) && {
        community: {
          ...(community && { name: community }),
          ...(lga && { lga: { name: lga } }),
        },
      }),
      ...(q && {
        OR: [
          { name: contains(q) },
          { category: contains(q) },
          { description: contains(q) },
          { products: { has: q } },
        ],
      }),
    };
  }
}
