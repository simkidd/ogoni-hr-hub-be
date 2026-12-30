import { BadRequestException, Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import type { AuthUser } from "../../common/types/auth-user.type";
import { contains } from "../../common/utils/contains";
import { found } from "../../common/utils/found";
import { normalizeName } from "../../common/utils/normalize-name";
import { placeSelect, toPlace } from "../../common/utils/place";
import { AuditService } from "../audit/audit.service";
import { AuthService } from "../auth/auth.service";
import { CentresService } from "../centres/centres.service";
import { PrismaService } from "../prisma/prisma.service";
import { STAFF_ROLES } from "../roles/roles.constants";
import type { ListPeopleQueryDto, RegisterPersonDto } from "./dto/people.dto";

const summary = {
  id: true,
  fullName: true,
  phone: true,
  email: true,
  status: true,
  verificationStatus: true,
  createdAt: true,
  community: placeSelect,
  roles: { select: { role: { select: { name: true } } } },
  workerProfile: { select: { occupation: true } },
  professionalProfile: { select: { occupation: true } },
} satisfies Prisma.UserSelect;

const toSummary = ({
  community,
  roles,
  workerProfile,
  professionalProfile,
  verificationStatus,
  createdAt,
  ...rest
}: Prisma.UserGetPayload<{ select: typeof summary }>) => ({
  ...rest,
  ...toPlace(community),
  role: roles[0]?.role.name ?? null,
  occupation: (workerProfile ?? professionalProfile)?.occupation ?? null,
  verification: verificationStatus,
  registeredAt: createdAt,
});

@Injectable()
export class PeopleService {
  constructor(
    private readonly db: PrismaService,
    private readonly auth: AuthService,
    private readonly centres: CentresService,
    private readonly audit: AuditService,
  ) {}

  async list(
    user: AuthUser,
    { q, role, lga, verification, page, limit }: ListPeopleQueryDto,
  ) {
    const where: Prisma.UserWhereInput = {
      AND: [
        this.visibleTo(user),
        role ? { roles: { some: { role: { name: role } } } } : {},
        lga ? { community: { lga: { name: lga } } } : {},
        verification ? { verificationStatus: verification } : {},
        q
          ? {
              OR: [
                { fullName: contains(q) },
                { phone: contains(q.replace(/^0/, "")) },
                { email: contains(q) },
              ],
            }
          : {},
      ],
    };
    const [rows, total] = await Promise.all([
      this.db.user.findMany({
        where,
        select: summary,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...paginate(page, limit),
      }),
      this.db.user.count({ where }),
    ]);
    return new Paginated(rows.map(toSummary), total, page, limit);
  }

  async one(user: AuthUser, id: string) {
    const person = found(
      await this.db.user.findFirst({
        where: { AND: [{ id }, this.visibleTo(user)] },
        select: {
          ...summary,
          gender: true,
          currentLocation: true,
          workerProfile: true,
          professionalProfile: true,
          diasporaProfile: true,
          skills: { select: { skill: { select: { name: true } } } },
          documents: {
            select: {
              id: true,
              type: true,
              fileName: true,
              status: true,
              createdAt: true,
            },
            orderBy: { createdAt: "desc" },
          },
          verifications: {
            select: {
              id: true,
              status: true,
              note: true,
              createdAt: true,
              reviewedAt: true,
              reviewedBy: { select: { fullName: true } },
            },
            orderBy: { createdAt: "desc" },
          },
          registeredBy: { select: { id: true, fullName: true } },
          registeredCentre: { select: { id: true, name: true } },
        },
      }),
      "Person",
    );
    const {
      skills,
      gender,
      currentLocation,
      diasporaProfile,
      documents,
      verifications,
      registeredBy,
      registeredCentre,
      ...rest
    } = person;
    return {
      ...toSummary(rest),
      gender,
      currentLocation,
      skills: skills.map((s) => s.skill.name),
      work: person.workerProfile ?? person.professionalProfile,
      diaspora: diasporaProfile,
      documents,
      verifications,
      registeredBy,
      registeredCentre,
    };
  }

  async register(
    user: AuthUser,
    { centreId, fullName, ...dto }: RegisterPersonDto,
  ) {
    if (dto.password.length < 10)
      throw new BadRequestException([
        "password must be at least 10 characters",
      ]);
    await this.centres.assertCanRegisterAt(user, centreId);
    const person = await this.auth.createAccount(
      { ...dto, fullName: normalizeName(fullName) },
      { registeredById: user.id, registeredCentreId: centreId },
    );
    await this.audit.record({
      actorId: user.id,
      action: "person.register",
      entity: "User",
      entityId: person.id,
      metadata: { centreId },
    });
    return this.one(user, person.id);
  }

  /** Staff accounts are never listed here. */
  private visibleTo({ id, roles }: AuthUser): Prisma.UserWhereInput {
    const members: Prisma.UserWhereInput = {
      roles: { none: { role: { name: { in: STAFF_ROLES } } } },
    };
    if (roles.includes("ADMIN") || roles.includes("VERIFICATION_OFFICER"))
      return members;
    return {
      ...members,
      registeredCentre: { officers: { some: { userId: id } } },
    };
  }
}
