import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { Paginated } from "../../common/types/api-response.type";
import { bestMatches, inOrder } from "../../common/utils/best-matches";
import { paginate } from "../../common/utils/paginate";
import { contains } from "../../common/utils/contains";
import { found } from "../../common/utils/found";
import { placeSelect, toPlace } from "../../common/utils/place";
import { publicName } from "../../common/utils/public-name";
import { PrismaService } from "../prisma/prisma.service";
import { openJob } from "../jobs/open-job";
import type { ListTalentQueryDto, MatchTalentQueryDto } from "./dto/talent.dto";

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
    community,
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
        lga || community
          ? {
              community: {
                ...(community && { name: community }),
                ...(lga && { lga: { name: lga } }),
              },
            }
          : {},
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

  /** Listed people with a skill this employer's open jobs ask for, leaving out those who applied. */
  async matches(userId: string, { jobId, page, limit }: MatchTalentQueryDto) {
    const job: Prisma.JobWhereInput = {
      AND: [
        openJob(),
        { employer: { members: { some: { userId } } } },
        jobId ? { id: jobId } : {},
      ],
    };
    const wanted = await this.db.skill.findMany({
      where: { jobs: { some: { job } } },
    });
    const shared = { skillId: { in: wanted.map((s) => s.id) } };
    const rows = await this.db.user.findMany({
      where: {
        AND: [
          listed,
          {
            id: { not: userId },
            skills: { some: shared },
            jobApplications: { none: { job, status: { not: "WITHDRAWN" } } },
          },
        ],
      },
      select: { id: true, _count: { select: { skills: { where: shared } } } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    const ids = bestMatches(rows, page, limit);
    const people = await this.db.user.findMany({
      where: { id: { in: ids } },
      select,
    });
    const names = new Set(wanted.map((s) => s.name));
    return new Paginated(
      inOrder(ids, people.map(toTalent)).map((person) => ({
        ...person,
        matchingSkills: person.skills.filter((s) => names.has(s)),
      })),
      rows.length,
      page,
      limit,
    );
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
    const [workers, professionals, lgas, places] = await Promise.all([
      this.db.workerProfile.findMany(args),
      this.db.professionalProfile.findMany(args),
      this.db.lga.findMany({
        orderBy: { name: "asc" },
        select: { name: true },
      }),
      this.db.community.findMany({
        where: { users: { some: listed } },
        ...placeSelect,
        orderBy: { name: "asc" },
      }),
    ]);
    return {
      occupations: [
        ...new Set([...workers, ...professionals].map((p) => p.occupation)),
      ].sort(),
      lgas: lgas.map((l) => l.name),
      communities: places.map((p) => ({ name: p.name, lga: p.lga.name })),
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
