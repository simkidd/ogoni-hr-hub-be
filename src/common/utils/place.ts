/** Prisma `select` for a community with its LGA. */
export const placeSelect = {
  select: { name: true, lga: { select: { name: true } } },
} as const;

type Place = { name: string; lga: { name: string } } | null;
export const toPlace = (community: Place) => ({
  community: community?.name ?? null,
  lga: community?.lga.name ?? null,
});
