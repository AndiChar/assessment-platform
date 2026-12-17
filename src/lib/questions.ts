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
  topics?: { id: string; title: string; questions: PoolQuestion[] }[];
  roles?: { role: string; questions: PoolQuestion[] }[];
};

function readPool(filename: string): PoolFile {
  const filePath = path.join(process.cwd(), "questions", filename);
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as PoolFile;
}

export function getQuestionsForRole(role: string): PoolQuestion[] {
  const universal = readPool("pool.universal.json");
  const roles = readPool("pool.roles.json");
  const topics = readPool("pool.topics.json");

  const fromUniversal =
    universal.topics?.flatMap((t) => t.questions ?? []) ?? [];

  const fromTopics =
    topics.topics?.flatMap((t) => t.questions ?? []) ?? [];

  const normalizedRole = role.trim().toLowerCase();
  const fromRole =
    roles.roles
      ?.filter((r) => r.role.trim().toLowerCase() === normalizedRole)
      .flatMap((r) => r.questions ?? []) ?? [];

  const seen = new Set<string>();
  const result: PoolQuestion[] = [];

  for (const q of [...fromUniversal, ...fromRole, ...fromTopics]) {
    if (!seen.has(q.id)) {
      seen.add(q.id);
      result.push(q);
    }
  }

  return result;
}
