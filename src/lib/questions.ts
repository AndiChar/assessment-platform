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
  return s.trim().toLowerCase().replace(/ё/g, "е");
}

export function getQuestionsForRole(role: string): PoolQuestion[] {
  const interview = readPool("pool.interview.json");
  const roles = readPool("pool.roles.json");

  const fromInterview =
    interview.blocks?.flatMap((b) => b.questions ?? []) ?? [];

  const normalizedRole = norm(role);

  let roleEntry: { role: string; questions: PoolQuestion[] } | undefined;

  if (normalizedRole.length >= 2) {
    roleEntry =
      roles.roles?.find((r) => norm(r.role) === normalizedRole) ??
      roles.roles?.find((r) => {
        const rName = norm(r.role);
        return (
          rName.length >= 3 &&
          (rName.includes(normalizedRole) || normalizedRole.includes(rName))
        );
      });
  }

  const fromRole = roleEntry?.questions ?? [];

  const seen = new Set<string>();
  const result: PoolQuestion[] = [];

  for (const q of [...fromInterview, ...fromRole]) {
    if (!seen.has(q.id)) {
      seen.add(q.id);
      result.push(q);
    }
  }

  return result.slice(0, 25);
}
