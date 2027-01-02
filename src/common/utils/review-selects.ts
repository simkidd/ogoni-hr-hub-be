import type { Prisma } from "../../generated/prisma/client";

/** What an officer sees of a record's documents and earlier checks. */
export const reviewSelects = {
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
} satisfies Pick<Prisma.UserSelect, "documents" | "verifications">;

/** The latest decision with its note, for the people it is about. */
export const lastReviewSelect = {
  where: { status: { not: "PENDING" } },
  select: { status: true, note: true, reviewedAt: true },
  orderBy: { createdAt: "desc" },
  take: 1,
} satisfies Prisma.User$verificationsArgs;

export const contactSelect = {
  select: { id: true, fullName: true, phone: true, email: true },
} as const;
