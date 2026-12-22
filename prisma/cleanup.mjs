import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
});
const prisma = new PrismaClient({ adapter });

const args = process.argv.slice(2);
const keepArg = args.find((a) => a.startsWith("--keep="));
const keepCodes = keepArg
  ? keepArg
      .replace("--keep=", "")
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
  : ["DEMO"];

const purgeAll = args.includes("--purge-all");
const yes = args.includes("--yes");

async function main() {
  const companies = await prisma.company.findMany({
    include: { _count: { select: { sessions: true } } },
  });

  const toDelete = purgeAll
    ? companies
    : companies.filter((c) => !keepCodes.includes(c.code.toUpperCase()));

  if (toDelete.length === 0) {
    console.log("Нечего удалять. Все компании в списке сохранения:", keepCodes.join(", "));
    return;
  }

  console.log("Будут удалены компании и все их сессии:");
  for (const c of toDelete) {
    console.log(` - ${c.code} | ${c.name} | сессий: ${c._count.sessions}`);
  }

  if (!yes) {
    console.log("\nЗапусти с флагом --yes, чтобы подтвердить удаление.");
    return;
  }

  for (const c of toDelete) {
    // Удаляем сессии (каскадно удалятся Answer, BlockSummary, Report)
    await prisma.session.deleteMany({ where: { companyId: c.id } });
    // Удаляем компанию
    await prisma.company.delete({ where: { id: c.id } });
    console.log(`Удалено: ${c.code} (${c.name})`);
  }

  console.log("Готово.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
