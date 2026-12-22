import fs from "fs";
import path from "path";

export type PoolQuestion = {
  id: string;
  topic: string;
  text: string;
  type: "open" | "choice" | "scale";
  options?: string[];
  scale?: string[];
  followUp?: Record<string, string>;
};

type PoolFile = {
  version: number;
  blocks?: { id: string; title: string; questions: PoolQuestion[] }[];
  topics?: { id: string; title: string; questions: PoolQuestion[] }[];
  roles?: { role: string; questions: PoolQuestion[] }[];
};

function readPool(filename: string): PoolFile {
  const filePath = path.join(process.cwd(), "questions", filename);
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as PoolFile;
}

function norm(s: string) {
  return s.trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function isManagerialRole(role: string): boolean {
  return /(генеральн|директор|заместител|руководител|главн)/i.test(role);
}

export function getQuestionsForRole(role: string): PoolQuestion[] {
  const interview = readPool("pool.interview.json");
  const roles = readPool("pool.roles.json");

  const fromInterview =
    interview.blocks?.flatMap((b) => b.questions ?? []) ?? [];

  const normalizedRole = norm(role);
  const candidates = roles.roles ?? [];

  let roleEntry: { role: string; questions: PoolQuestion[] } | undefined;

  if (normalizedRole.length >= 2) {
    roleEntry = candidates.find((r) => norm(r.role) === normalizedRole);

    if (!roleEntry) {
      roleEntry = candidates.find((r) => {
        const rName = norm(r.role);
        return (
          rName.length >= 3 &&
          (rName.includes(normalizedRole) || normalizedRole.includes(rName))
        );
      });
    }

    if (!roleEntry) {
      roleEntry = candidates.find((r) => {
        const rName = norm(r.role);
        if (rName.length < 6) return false;
        return levenshtein(rName, normalizedRole) <= 2;
      });
    }

    if (!roleEntry) {
      roleEntry = candidates.find((r) => {
        const rTokens = norm(r.role)
          .split(/[^a-zа-я0-9]+/)
          .filter((t) => t.length >= 4);
        const uTokens = normalizedRole
          .split(/[^a-zа-я0-9]+/)
          .filter((t) => t.length >= 4);
        if (rTokens.length === 0 || uTokens.length === 0) return false;
        let matches = 0;
        for (const rt of rTokens) {
          if (uTokens.some((ut) => ut === rt || levenshtein(ut, rt) <= 1)) {
            matches++;
          }
        }
        return matches >= Math.min(2, rTokens.length);
      });
    }
  }

  const maxRoleQuestions = isManagerialRole(role) ? 10 : 5;
  const fromRole = (roleEntry?.questions ?? []).slice(0, maxRoleQuestions);

  const seen = new Set<string>();
  const result: PoolQuestion[] = [];

  for (const q of [...fromInterview, ...fromRole]) {
    if (!seen.has(q.id)) {
      seen.add(q.id);
      result.push(q);
    }
  }

  return result.slice(0, 30);
}
