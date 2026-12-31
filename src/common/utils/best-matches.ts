/** The ids for one page, most shared skills first. Equal rows keep the order they came in. */
export const bestMatches = (
  rows: { id: string; _count: { skills: number } }[],
  page: number,
  limit: number,
) =>
  [...rows]
    .sort((a, b) => b._count.skills - a._count.skills)
    .slice((page - 1) * limit, page * limit)
    .map((row) => row.id);

/** A database returns rows in its own order, so this puts them back in the order of the ids. */
export const inOrder = <T extends { id: string }>(ids: string[], rows: T[]) =>
  ids.flatMap((id) => rows.find((row) => row.id === id) ?? []);
