import { BadRequestException } from "@nestjs/common";

const DAY = 24 * 60 * 60 * 1000;
/** Midnight in Nigeria, which is one hour ahead of UTC all year. */
const midnight = (day: string) => new Date(`${day}T00:00:00+01:00`);

/** A Prisma filter for the days from `from` to `to`, both included. Undefined when there is no limit. */
export function dayRange(from?: string | null, to?: string | null) {
  if (!from && !to) return undefined;
  if (from && to && from > to)
    throw new BadRequestException("The first day must be before the last day.");
  return {
    ...(from && { gte: midnight(from) }),
    ...(to && { lt: new Date(midnight(to).getTime() + DAY) }),
  };
}
