import type { Prisma } from "../../generated/prisma/client";

/** Finds each skill whatever its capitals, and adds the ones that are new. */
export async function skillIds(db: Prisma.TransactionClient, names: string[]) {
  if (!names.length) return [];
  const find = () =>
    db.skill.findMany({ where: { name: { in: names, mode: "insensitive" } } });
  const known = new Set((await find()).map((s) => s.name.toLowerCase()));
  const missing = names.filter((n) => !known.has(n.toLowerCase()));
  if (missing.length)
    await db.skill.createMany({
      data: missing.map((name) => ({ name })),
      skipDuplicates: true,
    });
  return (await find()).map(({ id }) => id);
}
