import "dotenv/config";
import { ROLES } from "../roles/roles.constants";
import { PrismaService } from "./prisma.service";

/** Needed by every installation, production included. Safe to run again. */
export const places: Record<string, string[]> = {
  Khana: ["Bori", "Beeri", "Taabaa", "Kpean"],
  Gokana: ["Kpor", "Bodo", "Bera", "Mogho"],
  Tai: ["Saakpenwa", "Kpite", "Korokoro", "Botem"],
  Eleme: ["Ogale", "Akpajo", "Alesa", "Ebubu"],
};

export async function seedBase(db: PrismaService) {
  await db.role.createMany({
    data: Object.values(ROLES).map((name) => ({ name })),
    skipDuplicates: true,
  });
  await db.lga.createMany({
    data: Object.keys(places).map((name) => ({ name })),
    skipDuplicates: true,
  });
  const lgas = await db.lga.findMany({
    where: { name: { in: Object.keys(places) } },
  });
  await db.community.createMany({
    data: lgas.flatMap((lga) =>
      places[lga.name].map((name) => ({ name, lgaId: lga.id })),
    ),
    skipDuplicates: true,
  });
}

async function main() {
  const db = new PrismaService();
  await seedBase(db).finally(() => db.$disconnect());
  console.log("Seeded roles, LGAs and communities.");
}

if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
