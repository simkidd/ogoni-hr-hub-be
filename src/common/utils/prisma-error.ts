/** True when a write failed because a unique value is already taken (Prisma P2002). */
export const isUniqueViolation = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === "P2002";
