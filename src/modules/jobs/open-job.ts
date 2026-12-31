import type { Prisma } from "../../generated/prisma/client";

/** Closing dates pass without anyone editing the job, so the date decides too. */
export const openJob = (): Prisma.JobWhereInput => ({
  status: "OPEN",
  OR: [{ closesAt: null }, { closesAt: { gt: new Date() } }],
  employer: { verificationStatus: { not: "REJECTED" } },
});
