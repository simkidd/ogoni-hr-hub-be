import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import { contains } from "../../common/utils/contains";
import { found } from "../../common/utils/found";
import { placeSelect, toPlace } from "../../common/utils/place";
import { publicName } from "../../common/utils/public-name";
import { PrismaService } from "../prisma/prisma.service";
import type { ListTalentQueryDto } from "./dto/talent.dto";

const profile = {
  select: {
    occupation: true,
    yearsExperience: true,
    education: true,
    certification: true,
    bio: true,
    availability: true,
    isPublic: true,
  },
} as const;
const select = {
  id: true,
  fullName: true,
  verificationStatus: true,
  createdAt: true,
  community: placeSelect,
  workerProfile: profile,
  professionalProfile: profile,
  skills: {
    select: { skill: { select: { name: true } } },
    orderBy: { skill: { name: "asc" } },
  },
} satisfies Prisma.UserSelect;

const inEither = (
  where: Prisma.WorkerProfileWhereInput & Prisma.ProfessionalProfileWhereInput,
): Prisma.UserWhereInput => ({
  OR: [{ workerProfile: where }, { professionalProfile: where }],
});

/** Only people who chose to be listed. A rejected or suspended account is never shown. */
const listed: Prisma.UserWhereInput = {
  status: "ACTIVE",
  verificationStatus: { not: "REJECTED" },
  ...inEither({ isPublic: true }),
};

@Injectable()
export class TalentService {
  constructor(private readonly db: PrismaService) {}

  async list({
    q,
    occupation,
    lga,
    availability,
    page,
    limit,
  }: ListTalentQueryDto) {
    const where: Prisma.UserWhereInput = {
      AND: [
        listed,
        occupation || availability
          ? inEither({
              isPublic: true,
              ...(occupation && { occupation }),
              ...(availability && { availability }),
            })
          : {},
        lga ? { community: { lga: { name: lga } } } : {},
        q
          ? {
              OR: [
                inEither({ occupation: contains(q) }),
                { skills: { some: { skill: { name: contains(q) } } } },
                {
                  community: {
                    OR: [{ name: contains(q) }, { lga: { name: contains(q) } }],
                  },
                },
                // First name only: a surname search would reveal what the page hides.
                ...(/\s/.test(q)
                  ? []
                  : [
                      {
                        fullName: {
                          startsWith: q,
                          mode: "insensitive" as const,
                        },
                      },
                    ]),
              ],
            }
          : {},
      ],
    };
    const [rows, total] = await Promise.all([
      this.db.user.findMany({
        where,
        select,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        ...paginate(page, limit),
      }),
      this.db.user.count({ where }),
    ]);
    return new Paginated(rows.map(toTalent), total, page, limit);
  }

  async one(id: string) {
    return toTalent(
      found(
        await this.db.user.findFirst({ where: { id, ...listed }, select }),
        "Profile",
      ),
    );
  }

  async filters() {
    const args = {
      where: { isPublic: true, user: listed },
      distinct: ["occupation" as const],
      select: { occupation: true },
    };
    const [workers, professionals, lgas] = await Promise.all([
      this.db.workerProfile.findMany(args),
      this.db.professionalProfile.findMany(args),
      this.db.lga.findMany({
        orderBy: { name: "asc" },
        select: { name: true },
      }),
    ]);
    return {
      occupations: [
        ...new Set([...workers, ...professionals].map((p) => p.occupation)),
      ].sort(),
      lgas: lgas.map((l) => l.name),
    };
  }
}

/** Never add the full name, phone or email here: this is public. */
function toTalent({
  id,
  fullName,
  verificationStatus,
  community,
  workerProfile,
  professionalProfile,
  skills,
}: Prisma.UserGetPayload<{ select: typeof select }>) {
  const { isPublic: _, ...work } = [workerProfile, professionalProfile].find(
    (p) => p?.isPublic,
  )!;
  return {
    id,
    name: publicName(fullName),
    ...toPlace(community),
    ...work,
    skills: skills.map((s) => s.skill.name),
    verification: verificationStatus,
  };
}
