import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { SearchQueryDto } from "../../common/dto/page-query.dto";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import { contains } from "../../common/utils/contains";
import { PrismaService } from "../prisma/prisma.service";
import { VerificationsService } from "../verifications/verifications.service";
import type { SaveEmployerDto } from "./dto/employer.dto";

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

  async list({ q, page, limit }: SearchQueryDto) {
    const where = q
      ? { OR: [{ name: contains(q) }, { industry: contains(q) }] }
      : {};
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

  async mine(userId: string) {
    const employer = await this.db.employer.findFirst({
      where: { members: { some: { userId } } },
      select,
      orderBy: { createdAt: "asc" },
    });
    if (!employer) return null;
    const { verificationStatus, ...rest } = employer;
    return { ...rest, verification: verificationStatus };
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
