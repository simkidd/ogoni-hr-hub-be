import type { ApplicationStatus } from "../../generated/prisma/client";

/** How many people applied for one course or scholarship, by status. Withdrawn ones are left out. */
export function applicantCounts(
  rows: { status: ApplicationStatus; _count: number }[],
) {
  const counts = { SUBMITTED: 0, SHORTLISTED: 0, ACCEPTED: 0, REJECTED: 0 };
  for (const { status, _count } of rows)
    if (status !== "WITHDRAWN") counts[status] = _count;
  return counts;
}
