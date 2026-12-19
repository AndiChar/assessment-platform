import { prisma } from "@/lib/db";
import { estimateInsights, type InsightResult } from "@/lib/insights";
import { findCompanyByCodeOrName } from "@/lib/companyLookup";

function uniqueStrings(items: any[], limit = 12): string[] {
  const seen = new Set<string>();
  const res: string[] = [];
  for (const item of items) {
    const s = String(item ?? "").trim();
    if (!s) continue;
    const key = s.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      res.push(s);
      if (res.length >= limit) break;
    }
  }
  return res;
}

function dedupeTasks(tasks: { title: string; role: string; trigger: string }[]) {
  const seen = new Set<string>();
  return tasks.filter((t) => {
    const k = t.title.trim().toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export type GroupReport = {
  key: string;
  sessionsCount: number;
  completedCount: number;
  totalEstimatedHours: number;
  topPains: string[];
  aiHypotheses: string[];
  limits: string[];
  taskDraft: { title: string; role: string; trigger: string }[];
};

export type SessionListItem = {
  id: string;
  department: string;
  role: string;
  status: string;
  createdAt: string;
  hasReport: boolean;
  estimatedHours: number;
};

export type CompanyReport = {
  company: { id: string; name: string; code: string; industry: string | null };
  sessionsCount: number;
  completedCount: number;
  departments: string[];
  roles: string[];
  totalEstimatedHours: number;
  topPains: string[];
  aiHypotheses: string[];
  limits: string[];
  taskDraft: { title: string; role: string; trigger: string }[];
  byDepartment: GroupReport[];
  byRole: GroupReport[];
  sessions: SessionListItem[];
};

type Enriched = {
  session: any;
  insight: InsightResult;
  payload: any;
};

function buildGroup(key: string, items: Enriched[]): GroupReport {
  const topPains: string[] = [];
  const aiHypotheses: string[] = [];
  const limits: string[] = [];
  const tasks: { title: string; role: string; trigger: string }[] = [];
  let totalHours = 0;
  let completed = 0;

  for (const it of items) {
    totalHours += it.insight.hoursPerWeek;
    if (it.session.status === "completed") completed++;
    const p = it.payload;
    if (!p) continue;
    if (Array.isArray(p.top_pains)) topPains.push(...p.top_pains);
    if (Array.isArray(p.ai_hypotheses)) aiHypotheses.push(...p.ai_hypotheses);
    if (Array.isArray(p.limits)) limits.push(...p.limits);
    if (Array.isArray(p.task_draft)) {
      for (const t of p.task_draft) {
        if (t && t.title) {
          tasks.push({
            title: String(t.title),
            role: String(t.role ?? it.session.role),
            trigger: String(t.trigger ?? ""),
          });
        }
      }
    }
  }

  return {
    key,
    sessionsCount: items.length,
    completedCount: completed,
    totalEstimatedHours: totalHours,
    topPains: uniqueStrings(topPains),
    aiHypotheses: uniqueStrings(aiHypotheses),
    limits: uniqueStrings(limits),
    taskDraft: dedupeTasks(tasks).slice(0, 15),
  };
}

export async function buildCompanyReport(
  codeOrName: string
): Promise<CompanyReport | null> {
  const basic = await findCompanyByCodeOrName(codeOrName);
  if (!basic) return null;

  const company = await prisma.company.findUnique({
    where: { id: basic.id },
    include: {
      sessions: {
        orderBy: { createdAt: "desc" },
        include: {
          report: true,
          answers: { include: { question: true } },
        },
      },
    },
  });
  if (!company) return null;

  const enriched: Enriched[] = company.sessions.map((s) => {
    const insight = estimateInsights(
      s.answers.map((a) => ({ raw: a.raw, questionText: a.question.text }))
    );
    return {
      session: s,
      insight,
      payload: (s.report?.payload as any) ?? null,
    };
  });

  const completed = company.sessions.filter((s) => s.status === "completed");

  const departments = uniqueStrings(
    company.sessions.map((s) => s.department.trim() || "Без отдела"),
    20
  );
  const roles = uniqueStrings(
    company.sessions.map((s) => s.role.trim() || "Без должности"),
    20
  );

  const allPains: string[] = [];
  const allHypotheses: string[] = [];
  const allLimits: string[] = [];
  const allTasks: { title: string; role: string; trigger: string }[] = [];
  let totalHours = 0;

  for (const it of enriched) {
    totalHours += it.insight.hoursPerWeek;
    const p = it.payload;
    if (!p) continue;
    if (Array.isArray(p.top_pains)) allPains.push(...p.top_pains);
    if (Array.isArray(p.ai_hypotheses)) allHypotheses.push(...p.ai_hypotheses);
    if (Array.isArray(p.limits)) allLimits.push(...p.limits);
    if (Array.isArray(p.task_draft)) {
      for (const t of p.task_draft) {
        if (t && t.title) {
          allTasks.push({
            title: String(t.title),
            role: String(t.role ?? it.session.role),
            trigger: String(t.trigger ?? ""),
          });
        }
      }
    }
  }

  const deptMap = new Map<string, Enriched[]>();
  const roleMap = new Map<string, Enriched[]>();

  for (const it of enriched) {
    const d = it.session.department.trim() || "Без отдела";
    if (!deptMap.has(d)) deptMap.set(d, []);
    deptMap.get(d)!.push(it);

    const r = it.session.role.trim() || "Без должности";
    if (!roleMap.has(r)) roleMap.set(r, []);
    roleMap.get(r)!.push(it);
  }

  const byDepartment = Array.from(deptMap.entries()).map(([key, items]) =>
    buildGroup(key, items)
  );
  const byRole = Array.from(roleMap.entries()).map(([key, items]) =>
    buildGroup(key, items)
  );

  const sessionsList: SessionListItem[] = enriched.map((it) => ({
    id: it.session.id,
    department: it.session.department.trim() || "Без отдела",
    role: it.session.role.trim() || "Без должности",
    status: it.session.status,
    createdAt: it.session.createdAt.toISOString(),
    hasReport: Boolean(it.session.report),
    estimatedHours: it.insight.hoursPerWeek,
  }));

  return {
    company: {
      id: company.id,
      name: company.name,
      code: company.code,
      industry: company.industry,
    },
    sessionsCount: company.sessions.length,
    completedCount: completed.length,
    departments,
    roles,
    totalEstimatedHours: totalHours,
    topPains: uniqueStrings(allPains),
    aiHypotheses: uniqueStrings(allHypotheses),
    limits: uniqueStrings(allLimits),
    taskDraft: dedupeTasks(allTasks).slice(0, 15),
    byDepartment,
    byRole,
    sessions: sessionsList,
  };
}
