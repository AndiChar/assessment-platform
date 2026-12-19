import { prisma } from "@/lib/db";

function norm(s: string) {
  return s
    .trim()
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[«»""''`]/g, "")
    .replace(/\s+/g, " ");
}

export async function findCompanyByCodeOrName(input: string) {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const byCode = await prisma.company.findUnique({
    where: { code: trimmed.toUpperCase() },
  });
  if (byCode) return byCode;

  const target = norm(trimmed);
  if (!target) return null;

  const all = await prisma.company.findMany();

  return (
    all.find((c) => norm(c.name) === target) ??
    all.find((c) => {
      const n = norm(c.name);
      return n.includes(target) || target.includes(n);
    }) ??
    null
  );
}

export async function resolveOrCreateCompany(input: string) {
  const trimmed = input.trim();

  if (!trimmed) {
    const existing = await prisma.company.findUnique({
      where: { code: "DEFAULT" },
    });
    if (existing) return existing;

    return prisma.company.create({
      data: {
        name: "Без компании",
        code: "DEFAULT",
      },
    });
  }

  const found = await findCompanyByCodeOrName(trimmed);
  if (found) return found;

  // Если компания не найдена — создаём автоматически
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const code = `C${Date.now().toString(36).toUpperCase()}${suffix}`;

  return prisma.company.create({
    data: {
      name: trimmed,
      code,
    },
  });
}
