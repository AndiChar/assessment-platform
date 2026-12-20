import { prisma } from "@/lib/db";

const LEGAL_FORMS = [
  "ооо",
  "оао",
  "зао",
  "пао",
  "ао",
  "ип",
  "нко",
  "фгуп",
  "муп",
  "гуп",
  "тоо",
];

function normDisplay(s: string) {
  return s.trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");
}

// Ключ для сравнения: нижний регистр, ё→е, только буквы/цифры,
// без организационно-правовой формы в начале.
export function companyMatchKey(s: string) {
  let t = normDisplay(s).replace(/[^a-zа-я0-9]+/gi, "");
  for (const lf of LEGAL_FORMS) {
    if (t.startsWith(lf) && t.length > lf.length + 2) {
      t = t.slice(lf.length);
      break;
    }
  }
  return t;
}

function matchScore(a: string, b: string): number {
  if (!a || !b) return -1;
  if (a === b) return 100;

  const minLen = Math.min(a.length, b.length);
  if (minLen < 4) return -1;

  let base = -1;
  if (a.startsWith(b) || b.startsWith(a)) base = 70;
  else if (a.includes(b) || b.includes(a)) base = 50;
  if (base < 0) return -1;

  // Штраф за большую разницу длин, чтобы «строй» не матчился с «стройкомплект»
  const penalty = Math.min(30, Math.abs(a.length - b.length) * 3);
  return base - penalty;
}

export async function findCompanyByCodeOrName(input: string) {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // 1. Точный код (DEMO, CXXXX и т.п.)
  const byCode = await prisma.company.findUnique({
    where: { code: trimmed.toUpperCase() },
  });
  if (byCode) return byCode;

  // 2. Нормализованное совпадение по названию
  const key = companyMatchKey(trimmed);
  if (!key || key.length < 3) return null;

  const all = await prisma.company.findMany();

  let best: { company: (typeof all)[number]; score: number } | null = null;

  for (const c of all) {
    const cKey = companyMatchKey(c.name) || companyMatchKey(c.code);
    const score = matchScore(cKey, key);
    if (score > 0 && (!best || score > best.score)) {
      best = { company: c, score };
    }
  }

  return best?.company ?? null;
}

export async function resolveOrCreateCompany(input: string) {
  const trimmed = input.trim();

  if (!trimmed) {
    const existing = await prisma.company.findUnique({
      where: { code: "DEFAULT" },
    });
    if (existing) return existing;

    return prisma.company.create({
      data: { name: "Без компании", code: "DEFAULT" },
    });
  }

  const found = await findCompanyByCodeOrName(trimmed);
  if (found) return found;

  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const code = `C${Date.now().toString(36).toUpperCase()}${suffix}`;

  return prisma.company.create({
    data: {
      name: trimmed,
      code,
    },
  });
}
