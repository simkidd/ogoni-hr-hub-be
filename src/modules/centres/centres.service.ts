import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { AuthUser } from "../../common/types/auth-user.type";
import { found } from "../../common/utils/found";
import { placeSelect, toPlace } from "../../common/utils/place";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateCentreDto, UpdateCentreDto } from "./dto/centre.dto";

const publicSelect = {
  id: true,
  name: true,
  status: true,
  community: placeSelect,
} as const;

@Injectable()
export class CentresService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list() {
    const centres = await this.db.centre.findMany({
      select: publicSelect,
      orderBy: { name: "asc" },
    });
    return centres.map(({ community, ...c }) => ({
      ...c,
      ...toPlace(community),
    }));
  }

  async manage() {
    const centres = await this.db.centre.findMany({
      select: {
        ...publicSelect,
        officers: {
          select: { user: { select: { id: true, fullName: true } } },
        },
        _count: { select: { registeredUsers: true } },
      },
      orderBy: { name: "asc" },
    });
    return centres.map(({ community, officers, _count, ...c }) => ({
      ...c,
      ...toPlace(community),
      officers: officers.map((o) => o.user),
      registrations: _count.registeredUsers,
    }));
  }

  async mine(officerId: string) {
    const centres = await this.db.centre.findMany({
      where: { officers: { some: { userId: officerId } } },
      select: publicSelect,
      orderBy: { name: "asc" },
    });
    // Midnight in Nigeria, which is one hour ahead of UTC all year.
    const today = new Date(
      new Date(Date.now() + 3_600_000).setUTCHours(0, 0, 0, 0) - 3_600_000,
    );
    return Promise.all(
      centres.map(async ({ community, ...centre }) => {
        const where = { registeredCentreId: centre.id };
        const [total, registeredToday, pending] = await Promise.all([
          this.db.user.count({ where }),
          this.db.user.count({
            where: { ...where, createdAt: { gte: today } },
          }),
          this.db.user.count({
            where: { ...where, verificationStatus: "PENDING" },
          }),
        ]);
        return {
          ...centre,
          ...toPlace(community),
          total,
          today: registeredToday,
          pending,
        };
      }),
    );
  }

  async create(adminId: string, dto: CreateCentreDto) {
    const { community, ...centre } = await this.db.centre.create({
      data: dto,
      select: publicSelect,
    });
    await this.record(adminId, "centre.create", centre.id);
    return { ...centre, ...toPlace(community) };
  }

  async update(adminId: string, id: string, dto: UpdateCentreDto) {
    const { community, ...centre } = await this.db.centre.update({
      where: { id },
      data: dto,
      select: publicSelect,
    });
    await this.record(adminId, "centre.update", id);
    return { ...centre, ...toPlace(community) };
  }

  async assign(adminId: string, centreId: string, userId: string) {
    found(
      await this.db.centre.findUnique({ where: { id: centreId } }),
      "Centre",
    );
    if (
      !(await this.db.userRole.count({
        where: { userId, role: { name: "REGISTRATION_OFFICER" } },
      }))
    )
      throw new BadRequestException("Choose a registration officer.");
    await this.db.centreOfficer.createMany({
      data: { centreId, userId },
      skipDuplicates: true,
    });
    await this.record(adminId, "centre.assign_officer", centreId, userId);
  }

  async unassign(adminId: string, centreId: string, userId: string) {
    const { count } = await this.db.centreOfficer.deleteMany({
      where: { centreId, userId },
    });
    found(count || null, "Officer");
    await this.record(adminId, "centre.remove_officer", centreId, userId);
  }

  /** Registration officers may register only at a centre they are assigned to. */
  async assertCanRegisterAt(user: AuthUser, centreId: string) {
    found(
      await this.db.centre.findUnique({ where: { id: centreId } }),
      "Centre",
    );
    if (user.roles.includes("ADMIN")) return;
    if (
      !(await this.db.centreOfficer.count({
        where: { centreId, userId: user.id },
      }))
    )
      throw new ForbiddenException("You are not assigned to this centre.");
  }

  private record(
    actorId: string,
    action: string,
    entityId: string,
    officerId?: string,
  ) {
    return this.audit.record({
      actorId,
      action,
      entity: "Centre",
      entityId,
      ...(officerId && { metadata: { officerId } }),
    });
  }
}
