import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const adapter = new PrismaBetterSqlite3({
  url: "file:./prisma/dev.db",
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const company = await prisma.company.upsert({
    where: { code: "DEMO" },
    update: {},
    create: {
      name: "ООО «Демо-Компания»",
      code: "DEMO",
      industry: "Производство и торговля",
    },
  });
  console.log("Seeded company:", company.name, "| code:", company.code);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });