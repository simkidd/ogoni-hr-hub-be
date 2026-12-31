import { ConflictException, Injectable } from "@nestjs/common";
import type { AuthUser } from "../../common/types/auth-user.type";
import { found } from "../../common/utils/found";
import { placeSelect, toPlace } from "../../common/utils/place";
import { isUniqueViolation } from "../../common/utils/prisma-error";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { skillIds } from "../skills/skill-ids";
import { VerificationsService } from "../verifications/verifications.service";
import type {
  DiasporaDetailsDto,
  PersonalDetailsDto,
  WorkDetailsDto,
} from "./dto/profile.dto";

@Injectable()
export class ProfilesService {
  constructor(
    private readonly db: PrismaService,
    private readonly verifications: VerificationsService,
    private readonly audit: AuditService,
  ) {}

  async mine(userId: string) {
    const user = found(
      await this.db.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          gender: true,
          currentLocation: true,
          communityId: true,
          verificationStatus: true,
          createdAt: true,
          community: placeSelect,
          workerProfile: true,
          professionalProfile: true,
          diasporaProfile: true,
          skills: {
            select: { skill: { select: { name: true } } },
            orderBy: { skill: { name: "asc" } },
          },
          verifications: {
            where: { status: { not: "PENDING" } },
            select: { status: true, note: true, reviewedAt: true },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      }),
      "Profile",
    );
    const {
      community,
      workerProfile,
      professionalProfile,
      diasporaProfile,
      skills,
      verifications,
      verificationStatus,
      ...rest
    } = user;
    const work = workerProfile ?? professionalProfile;
    const parts = work
      ? [
          user.communityId,
          skills.length,
          work.occupation,
          work.yearsExperience,
          work.education,
          work.certification,
          work.bio,
        ]
      : [
          user.communityId,
          diasporaProfile?.country,
          diasporaProfile?.profession,
          diasporaProfile?.bio,
        ];
    return {
      ...rest,
      ...toPlace(community),
      verification: verificationStatus,
      lastReview: verifications[0] ?? null,
      skills: skills.map((s) => s.skill.name),
      work,
      diaspora: diasporaProfile,
      completion: Math.round(
        (parts.filter((p) => p !== null && p !== undefined && p !== 0).length /
          parts.length) *
          100,
      ),
    };
  }

  async savePersonal(userId: string, dto: PersonalDetailsDto) {
    await this.db
      .$transaction(async (tx) => {
        const { phone } = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { phone: true },
        });
        const newPhone = dto.phone !== undefined && dto.phone !== phone;
        await tx.user.update({
          where: { id: userId },
          data: { ...dto, ...(newPhone && { phoneVerifiedAt: null }) },
        });
        if (newPhone)
          await this.audit.record(
            {
              actorId: userId,
              action: "profile.phone_change",
              entity: "User",
              entityId: userId,
            },
            tx,
          );
      })
      .catch((error: unknown) => {
        throw isUniqueViolation(error)
          ? new ConflictException("Another account uses this phone number.")
          : error;
      });
    return this.mine(userId);
  }

  async saveWork(user: AuthUser, { skills, ...data }: WorkDetailsDto) {
    const userId = user.id;
    await this.db.$transaction(async (tx) => {
      const args = {
        where: { userId },
        create: { ...data, userId },
        update: data,
      };
      const before = user.roles.includes("ARTISAN")
        ? await tx.workerProfile.findUnique({ where: { userId } })
        : await tx.professionalProfile.findUnique({ where: { userId } });
      if (user.roles.includes("ARTISAN")) await tx.workerProfile.upsert(args);
      else await tx.professionalProfile.upsert(args);
      const ids = await skillIds(tx, skills);
      await tx.userSkill.deleteMany({
        where: { userId, skillId: { notIn: ids } },
      });
      await tx.userSkill.createMany({
        data: ids.map((skillId) => ({ userId, skillId })),
        skipDuplicates: true,
      });
      // An officer checked the old occupation and certificate, so a change needs a new check.
      const changed =
        !before ||
        before.occupation !== data.occupation ||
        (data.certification !== undefined &&
          before.certification !== data.certification);
      await this.verifications.request(tx, { userId }, changed);
    });
    return this.mine(userId);
  }

  async saveDiaspora(userId: string, dto: DiasporaDetailsDto) {
    await this.db.$transaction(async (tx) => {
      await tx.diasporaProfile.upsert({
        where: { userId },
        create: { ...dto, userId },
        update: dto,
      });
      await this.verifications.request(tx, { userId }, false);
    });
    return this.mine(userId);
  }
}
