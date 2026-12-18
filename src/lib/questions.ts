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

export function getQuestionsForRole(role: string): PoolQuestion[] {
  const interview = readPool("pool.interview.json");
  const roles = readPool("pool.roles.json");

  const fromInterview =
    interview.blocks?.flatMap((b) => b.questions ?? []) ?? [];

  const normalizedRole = role.trim().toLowerCase();

  const roleEntry =
    roles.roles?.find((r) => r.role.trim().toLowerCase() === normalizedRole) ??
    roles.roles?.find((r) => {
      const rName = r.role.trim().toLowerCase();
      return normalizedRole.includes(rName) || rName.includes(normalizedRole);
    });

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
