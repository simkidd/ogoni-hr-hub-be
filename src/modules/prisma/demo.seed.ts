import "dotenv/config";
import * as argon2 from "argon2";
import { createHash } from "crypto";
import type { Prisma, VerificationStatus } from "../../generated/prisma/client";
import { STAFF_ROLES } from "../roles/roles.constants";
import * as demo from "./demo.data";
import { PrismaService } from "./prisma.service";
import { places, seedBase } from "./prisma.seed";

/** The same key always gives the same id, so running this again adds nothing twice. */
const id = (...key: (string | number)[]) => {
  const h = createHash("sha256")
    .update(`ogoni-demo:${key.join(":")}`)
    .digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const now = Date.now();
/** A date this many days from now. Negative is in the past. */
const day = (n: number) => new Date(now + n * 86_400_000);

const emailFor = (fullName: string) =>
  `${fullName.toLowerCase().replace(" ", ".")}@example.com`;
const towns = Object.values(places);

const people = demo.roster.map(([fullName, role, occupation], i) => {
  const staff = STAFF_ROLES.includes(role);
  const status: VerificationStatus = staff
    ? "VERIFIED"
    : i % 11 === 10 && role !== "EMPLOYER"
      ? "REJECTED"
      : i % 3 === 2
        ? "PENDING"
        : "VERIFIED";
  return {
    i,
    id: id("user", fullName),
    fullName,
    role,
    occupation,
    staff,
    status,
    town: towns[i % 4][Math.floor(i / 4) % 4],
    createdAt: day(i * 1.3 - 58),
  };
});
const withRole = (role: string) => people.filter((p) => p.role === role);
const named = (fullName: string) =>
  people.find((p) => p.fullName === fullName)!;

async function seedDemo(db: PrismaService, password: string) {
  const passwordHash = await argon2.hash(password);
  const [roles, communities, lgas] = await Promise.all([
    db.role.findMany(),
    db.community.findMany({ include: { lga: true } }),
    db.lga.findMany(),
  ]);
  const town = (name: string) => communities.find((c) => c.name === name)!;
  const [verifier] = withRole("VERIFICATION_OFFICER");
  const [reviewer] = withRole("FUNDING_REVIEWER");
  const [admin] = withRole("ADMIN");
  const skip = { skipDuplicates: true };

  await db.$transaction(
    async (tx) => {
      // People. Staff first, because members point at the officer who registered them.
      const user = (p: (typeof people)[number]): Prisma.UserCreateManyInput => {
        const centre =
          !p.staff && Math.floor(p.i / 4) % 2 === 0
            ? demo.centres[p.i % 4]
            : undefined;
        return {
          id: p.id,
          fullName: p.fullName,
          email: emailFor(p.fullName),
          phone: `+234000${String(p.i + 1).padStart(7, "0")}`,
          passwordHash,
          communityId: town(p.town).id,
          verificationStatus: p.status,
          createdAt: p.createdAt,
          updatedAt: p.createdAt,
          registeredById: centre && named(centre.officer).id,
          registeredCentreId: centre && id("centre", centre.name),
        };
      };
      await tx.user.createMany({
        data: people.filter((p) => p.staff).map(user),
        ...skip,
      });
      await tx.centre.createMany({
        data: demo.centres.map((c) => ({
          id: id("centre", c.name),
          name: c.name,
          communityId: town(c.community).id,
          status: c.status,
        })),
        ...skip,
      });
      await tx.centreOfficer.createMany({
        data: demo.centres.map((c) => ({
          centreId: id("centre", c.name),
          userId: named(c.officer).id,
        })),
        ...skip,
      });
      await tx.user.createMany({
        data: people.filter((p) => !p.staff).map(user),
        ...skip,
      });
      await tx.userRole.createMany({
        data: people.map((p) => ({
          userId: p.id,
          roleId: roles.find((r) => r.name === p.role)!.id,
        })),
        ...skip,
      });

      // Work profiles and skills
      const profile = (p: (typeof people)[number]) => {
        const years = 1 + ((p.i * 7) % 18);
        const [first, second] = demo.skillsByOccupation[p.occupation!];
        const degree = p.role === "PROFESSIONAL";
        return {
          id: id("profile", p.fullName),
          userId: p.id,
          occupation: p.occupation!,
          yearsExperience: years,
          isPublic: true,
          education: degree ? "University degree" : "Technical college",
          certification: degree
            ? "Professional certificate"
            : "Trade certificate",
          availability: (["AVAILABLE", "OPEN_TO_OFFERS", "BUSY"] as const)[
            p.i % 3
          ],
          bio: `${p.occupation} from ${p.town} with ${years} ${years === 1 ? "year" : "years"} of experience in ${first.toLowerCase()} and ${second.toLowerCase()}.`,
        };
      };
      await tx.workerProfile.createMany({
        data: withRole("ARTISAN").map(profile),
        ...skip,
      });
      await tx.professionalProfile.createMany({
        data: withRole("PROFESSIONAL").map(profile),
        ...skip,
      });
      const skillNames = [
        ...new Set([
          ...Object.values(demo.skillsByOccupation).flat(),
          ...demo.jobs.flatMap((j) => j.skills),
        ]),
      ];
      await tx.skill.createMany({
        data: skillNames.map((name) => ({ name })),
        ...skip,
      });
      const skills = new Map(
        (await tx.skill.findMany({ where: { name: { in: skillNames } } })).map(
          (s) => [s.name, s.id],
        ),
      );
      const seekers = people.filter((p) => p.occupation);
      await tx.userSkill.createMany({
        data: seekers.flatMap((p) =>
          demo.skillsByOccupation[p.occupation!].map((s) => ({
            userId: p.id,
            skillId: skills.get(s)!,
          })),
        ),
        ...skip,
      });

      // Diaspora and mentors
      const abroad = withRole("DIASPORA");
      await tx.diasporaProfile.createMany({
        data: abroad.map((p, i) => ({
          id: id("diaspora", p.fullName),
          userId: p.id,
          country: ["United Kingdom", "Canada"][i],
          city: ["London", "Toronto"][i],
          profession: ["Finance consultant", "Export adviser"][i],
          interests: ["Mentorship", "Investment"],
          bio: "Glad to support people building something at home.",
        })),
        ...skip,
      });
      await tx.mentorProfile.createMany({
        data: abroad.map((p, i) => ({
          id: id("mentor", p.fullName),
          userId: p.id,
          expertise: [
            ["Finance", "Business planning"],
            ["Export", "Sales"],
          ][i],
          bio: "An hour a month by phone or video.",
        })),
        ...skip,
      });

      // Businesses, employers and jobs
      const owners = withRole("ENTREPRENEUR");
      await tx.business.createMany({
        data: demo.businesses.map((b, i) => ({
          ...b,
          id: id("business", b.name),
          ownerId: owners[i].id,
          communityId: town(owners[i].town).id,
          isPublic: true,
          verificationStatus: owners[i].status,
          createdAt: owners[i].createdAt,
        })),
        ...skip,
      });
      const contacts = withRole("EMPLOYER");
      await tx.employer.createMany({
        data: demo.employers.map((e, i) => ({
          ...e,
          id: id("employer", e.name),
          verificationStatus: contacts[i].status,
          createdAt: contacts[i].createdAt,
        })),
        ...skip,
      });
      await tx.employerMember.createMany({
        data: demo.employers.map((e, i) => ({
          employerId: id("employer", e.name),
          userId: contacts[i].id,
          role: "OWNER" as const,
        })),
        ...skip,
      });
      const posted = (i: number) => day(i - 14);
      await tx.job.createMany({
        data: demo.jobs.map(({ employer, skills: needs, ...job }, i) => ({
          ...job,
          id: id("job", job.title),
          employerId: id("employer", demo.employers[employer].name),
          location: demo.employers[employer].location,
          requirements:
            job.type === "APPRENTICESHIP"
              ? "No experience needed. Bring a willingness to learn and safe working habits."
              : `Working knowledge of ${needs.join(" and ").toLowerCase()}, with references from past work.`,
          status: i === 5 ? ("CLOSED" as const) : ("OPEN" as const),
          postedAt: posted(i),
          closesAt: day(i === 5 ? -2 : 21 + i * 2),
          createdAt: posted(i),
        })),
        ...skip,
      });
      await tx.jobSkill.createMany({
        data: demo.jobs.flatMap((j) =>
          j.skills.map((s) => ({
            jobId: id("job", j.title),
            skillId: skills.get(s)!,
          })),
        ),
        ...skip,
      });
      // Each job seeker applies for the jobs that ask for one of their skills.
      const matches = seekers.flatMap((p) =>
        demo.jobs.flatMap((job, j) =>
          job.skills.some((s) =>
            demo.skillsByOccupation[p.occupation!].includes(s),
          )
            ? [{ p, job, j }]
            : [],
        ),
      );
      await tx.jobApplication.createMany({
        data: matches.map(({ p, job, j }, i) => ({
          id: id("job-application", p.fullName, job.title),
          jobId: id("job", job.title),
          userId: p.id,
          status: demo.jobOutcomes[i % 5],
          submittedAt: new Date(posted(j).getTime() + (i % 3) * 3_600_000),
        })),
        ...skip,
      });
      await tx.savedItem.createMany({
        data: [
          {
            id: id("saved", 1),
            userId: seekers[0].id,
            jobId: id("job", "Pipe welder"),
          },
          {
            id: id("saved", 2),
            userId: contacts[0].id,
            savedUserId: seekers[0].id,
          },
          {
            id: id("saved", 3),
            userId: contacts[0].id,
            savedUserId: seekers[1].id,
          },
        ],
        ...skip,
      });

      // Reviews. An officer never reviews someone they registered; the verifier registers nobody.
      const review = (
        key: string,
        status: VerificationStatus,
        createdAt: Date,
        subject: object,
      ) => ({
        id: id("verification", key),
        status,
        createdAt,
        ...subject,
        ...(status !== "PENDING" && {
          reviewedById: verifier.id,
          reviewedAt: new Date(createdAt.getTime() + 43_200_000),
          note:
            status === "REJECTED"
              ? "The details could not be confirmed."
              : null,
        }),
      });
      await tx.verification.createMany({
        data: [
          ...people
            .filter((p) => !p.staff)
            .map((p) =>
              review(p.fullName, p.status, p.createdAt, { userId: p.id }),
            ),
          ...demo.businesses.map((b, i) =>
            review(b.name, owners[i].status, owners[i].createdAt, {
              businessId: id("business", b.name),
            }),
          ),
          ...demo.employers.map((e, i) =>
            review(e.name, contacts[i].status, contacts[i].createdAt, {
              employerId: id("employer", e.name),
            }),
          ),
        ],
        ...skip,
      });

      // Funding
      await tx.fundingProgramme.createMany({
        data: demo.programmes.map(({ closesIn, ...p }) => ({
          ...p,
          id: id("programme", p.name),
          closesAt: closesIn === null ? null : day(closesIn),
        })),
        ...skip,
      });
      const applications = demo.fundingApplications.map((a, i) => ({
        ...a,
        id: id("funding-application", i),
        reference: `OG-DEMO${String(418 + i).padStart(4, "0")}`,
        at: (step: number) => day(i - 24 + step * 3),
      }));
      await tx.fundingApplication.createMany({
        data: applications.map(
          ({ business, programme, amount, purpose, status, at, ...a }) => ({
            ...a,
            businessId: id("business", demo.businesses[business].name),
            applicantId: owners[business].id,
            programmeId: id("programme", demo.programmes[programme].name),
            amountRequested: amount,
            purpose,
            status,
            submittedAt: status === "DRAFT" ? null : at(1),
            createdAt: at(0),
          }),
        ),
        ...skip,
      });
      await tx.fundingStatusHistory.createMany({
        data: applications.flatMap((a) =>
          demo.fundingSteps[a.status].map((status, step) => ({
            id: id("funding-history", a.reference, status),
            applicationId: a.id,
            status,
            changedById: step < 2 ? owners[a.business].id : reviewer.id,
            note:
              status === "REJECTED"
                ? "The programme closed before the quote was confirmed."
                : null,
            createdAt: a.at(step),
          })),
        ),
        ...skip,
      });

      // Training, scholarships and mentorship
      await tx.trainingOpportunity.createMany({
        data: demo.trainings.map(({ startsIn, ...t }) => ({
          ...t,
          id: id("training", t.title),
          startsAt: day(startsIn),
          endsAt: day(startsIn + 5),
          closesAt: day(startsIn - 7),
          status: "OPEN" as const,
        })),
        ...skip,
      });
      await tx.trainingApplication.createMany({
        data: [owners[0], owners[1], seekers[0]].map((p, i) => ({
          id: id("training-application", i),
          trainingId: id("training", demo.trainings[i].title),
          userId: p.id,
        })),
        ...skip,
      });
      await tx.scholarship.createMany({
        data: demo.scholarships.map((s, i) => ({
          ...s,
          id: id("scholarship", s.name),
          closesAt: day(40 + i * 15),
          status: "OPEN" as const,
        })),
        ...skip,
      });
      await tx.scholarshipApplication.createMany({
        data: [
          {
            id: id("scholarship-application", 1),
            scholarshipId: id("scholarship", demo.scholarships[1].name),
            userId: named("Monbari Letam").id,
          },
        ],
        ...skip,
      });
      await tx.mentorshipRequest.createMany({
        data: [
          {
            id: id("mentorship", 1),
            mentorId: id("mentor", abroad[0].fullName),
            menteeId: owners[0].id,
            topic: "Pricing for bulk buyers",
            status: "ACCEPTED",
          },
          {
            id: id("mentorship", 2),
            mentorId: id("mentor", abroad[0].fullName),
            menteeId: owners[4].id,
            topic: "Preparing accounts for a loan",
            status: "PENDING",
          },
        ],
        ...skip,
      });

      // Enquiries
      const ask = (n: number, name: string, message: string, to: object) => ({
        id: id("enquiry", n),
        name,
        email: `${name.toLowerCase().replace(" ", ".")}@example.com`,
        message,
        createdAt: day(-n),
        ...to,
      });
      await tx.enquiry.createMany({
        data: [
          ask(1, "Ibiso George", "Do you deliver garri to Port Harcourt?", {
            businessId: id("business", "Sira Foods"),
          }),
          ask(
            2,
            "Helen Okoro",
            "What is the price for 50 kg of cassava flour?",
            { businessId: id("business", "Sira Foods") },
          ),
          ask(
            3,
            "Paul Amadi",
            "Can you make 40 school uniforms by next month?",
            { businessId: id("business", "Vikue Stitches") },
          ),
          ask(4, "Ibiso George", "Are you free for a gate repair this week?", {
            recipientId: seekers[0].id,
          }),
          ask(
            5,
            "Helen Okoro",
            "Will there be a registration day in Taabaa?",
            {},
          ),
        ],
        ...skip,
      });

      // Summit records. The linked ones share a phone number with an existing person.
      await tx.summitRecord.createMany({
        data: people.slice(0, 24).map((p, i) => {
          const status = (
            ["NEW", "POSSIBLE_DUPLICATE", "INVITED", "ACTIVATED"] as const
          )[i % 4];
          const [first, last] = p.fullName.split(" ");
          const linked =
            status === "POSSIBLE_DUPLICATE" || status === "ACTIVATED";
          return {
            id: id("summit", i),
            sourceFile: "demo-summit.xlsx",
            rowNumber: i + 2,
            status,
            importedById: admin.id,
            occupation: p.occupation ?? null,
            category: p.role as "ARTISAN" | "PROFESSIONAL" | "ENTREPRENEUR",
            fullName:
              status === "ACTIVATED"
                ? p.fullName
                : linked
                  ? `${last} ${first}`
                  : `${first} ${people[(i + 9) % 24].fullName.split(" ")[1]}`,
            phone: linked
              ? `+234000${String(p.i + 1).padStart(7, "0")}`
              : `+234000${String(5001 + i).padStart(7, "0")}`,
            communityId: town(p.town).id,
            lgaId: lgas.find((l) => l.id === town(p.town).lgaId)!.id,
            matchedUserId: status === "POSSIBLE_DUPLICATE" ? p.id : null,
            activatedUserId: status === "ACTIVATED" ? p.id : null,
          };
        }),
        ...skip,
      });

      // Audit log
      const entry = (
        n: number,
        actorId: string,
        action: string,
        entity: string,
        entityId?: string,
      ) => ({
        id: id("audit", n),
        actorId,
        action,
        entity,
        entityId,
        createdAt: day(-n * 0.7),
      });
      await tx.auditLog.createMany({
        data: [
          entry(0, verifier.id, "person.verified", "User", people[0].id),
          entry(
            1,
            reviewer.id,
            "funding.shortlisted",
            "FundingApplication",
            applications[1].id,
          ),
          entry(
            2,
            named("Tanee Bari").id,
            "person.register",
            "User",
            people[4].id,
          ),
          entry(
            3,
            admin.id,
            "centre.assign_officer",
            "Centre",
            id("centre", "Kpor Centre"),
          ),
          entry(
            4,
            reviewer.id,
            "funding.approved",
            "FundingApplication",
            applications[3].id,
          ),
          entry(
            5,
            verifier.id,
            "business.verified",
            "Business",
            id("business", "Vikue Stitches"),
          ),
          entry(6, admin.id, "summit.import", "SummitRecord"),
          entry(
            7,
            reviewer.id,
            "funding.rejected",
            "FundingApplication",
            applications[5].id,
          ),
        ],
        ...skip,
      });
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}

async function main() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Demo data is not allowed in production.");
  const password = process.env.SEED_PASSWORD ?? "";
  if (password.length < 10)
    throw new Error(
      "Set SEED_PASSWORD in .env (at least 10 characters). Every demo account uses it.",
    );
  const db = new PrismaService();
  try {
    await seedBase(db);
    await seedDemo(db, password);
  } finally {
    await db.$disconnect();
  }
  console.log(
    `Seeded ${people.length} demo accounts. All use SEED_PASSWORD from .env. One of each role:`,
  );
  for (const role of new Set(people.map((p) => p.role)))
    console.log(`  ${role.padEnd(21)} ${emailFor(withRole(role)[0].fullName)}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
