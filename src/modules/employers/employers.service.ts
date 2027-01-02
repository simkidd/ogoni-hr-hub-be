import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import { contains } from "../../common/utils/contains";
import { found } from "../../common/utils/found";
import {
  contactSelect,
  lastReviewSelect,
  reviewSelects,
} from "../../common/utils/review-selects";
import { PrismaService } from "../prisma/prisma.service";
import { VerificationsService } from "../verifications/verifications.service";
import type {
  ListEmployersQueryDto,
  SaveEmployerDto,
} from "./dto/employer.dto";

const select = {
  id: true,
  name: true,
  industry: true,
  location: true,
  description: true,
  verificationStatus: true,
  createdAt: true,
} as const;

@Injectable()
export class EmployersService {
  constructor(
    private readonly db: PrismaService,
    private readonly verifications: VerificationsService,
  ) {}

  async list({ q, verification, page, limit }: ListEmployersQueryDto) {
    const where = {
      ...(verification && { verificationStatus: verification }),
      ...(q && { OR: [{ name: contains(q) }, { industry: contains(q) }] }),
    };
    const [rows, total] = await Promise.all([
      this.db.employer.findMany({
        where,
        select: {
          ...select,
          members: {
            select: { user: { select: { id: true, fullName: true } } },
            take: 1,
            orderBy: { createdAt: "asc" },
          },
          _count: { select: { jobs: { where: { status: "OPEN" } } } },
        },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        ...paginate(page, limit),
      }),
      this.db.employer.count({ where }),
    ]);
    return new Paginated(
      rows.map(({ members, _count, verificationStatus, ...e }) => ({
        ...e,
        verification: verificationStatus,
        contact: members[0]?.user ?? null,
        openJobs: _count.jobs,
      })),
      total,
      page,
      limit,
    );
  }

  /** Everything an officer needs to check one employer. */
  async one(id: string) {
    const { members, verificationStatus, ...employer } = found(
      await this.db.employer.findUnique({
        where: { id },
        select: {
          ...select,
          members: {
            select: { user: contactSelect },
            take: 1,
            orderBy: { createdAt: "asc" },
          },
          verifications: reviewSelects.verifications,
        },
      }),
      "Employer",
    );
    return {
      ...employer,
      verification: verificationStatus,
      contact: members[0]?.user ?? null,
    };
  }

  async mine(userId: string) {
    const employer = await this.db.employer.findFirst({
      where: { members: { some: { userId } } },
      select: { ...select, verifications: lastReviewSelect },
      orderBy: { createdAt: "asc" },
    });
    if (!employer) return null;
    const { verificationStatus, verifications, ...rest } = employer;
    return {
      ...rest,
      verification: verificationStatus,
      lastReview: verifications[0] ?? null,
    };
  }

  async save(userId: string, dto: SaveEmployerDto) {
    await this.db.$transaction(async (tx) => {
      // Holds the person's row, so two clicks cannot add two organisations.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
      const membership = await tx.employerMember.findFirst({
        where: { userId },
        include: { employer: true },
        orderBy: { createdAt: "asc" },
      });
      if (membership && membership.role !== "OWNER")
        throw new ForbiddenException(
          "Only the owner can change the organisation.",
        );
      const { id } = membership
        ? await tx.employer.update({
            where: { id: membership.employerId },
            data: dto,
          })
        : await tx.employer.create({
            data: { ...dto, members: { create: { userId, role: "OWNER" } } },
          });
      await this.verifications.request(
        tx,
        { employerId: id },
        !membership || membership.employer.name !== dto.name,
      );
    });
    return this.mine(userId);
  }

  /** The organisation this person posts jobs for. */
  async idFor(userId: string) {
    const membership = await this.db.employerMember.findFirst({
      where: { userId },
      orderBy: { createdAt: "asc" },
    });
    if (!membership)
      throw new ConflictException("Add your organisation first.");
    return membership.employerId;
  }
}
