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

export const contactSelect = {
  select: { id: true, fullName: true, phone: true, email: true },
} as const;
