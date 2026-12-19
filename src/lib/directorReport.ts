import { prisma } from "@/lib/db";
import { findCompanyByCodeOrName } from "@/lib/companyLookup";
import { estimateInsights } from "@/lib/insights";

export type DirectorReport = {
  company: { name: string; code: string; industry: string | null };
  sessionsCount: number;
  completedCount: number;
  completionRate: number;
  totalHoursPerWeek: number;
  hourlyRateRub: number;
  estimatedMonthlySavingsRub: number;
  topPains: { text: string; count: number }[];
  departments: { name: string; sessions: number; hoursPerWeek: number; topPain: string }[];
  aiSolutions: { pain: string; how: string; tools: string; effect: string }[];
  limits: string[];
};

function normPain(s: string) {
  return s.trim().toLowerCase().replace(/[.!?]+$/, "").replace(/\s+/g, " ");
}

export async function buildDirectorReport(
  codeOrName: string,
  hourlyRateRub = 1000
): Promise<DirectorReport | null> {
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

  const painCounts = new Map<string, { text: string; count: number }>();
  const limitsSet = new Set<string>();
  const solutionsMap = new Map<string, { pain: string; how: string; tools: string; effect: string }>();

  const deptMap = new Map<string, { sessions: number; hours: number; pains: string[] }>();

  let totalHours = 0;

  for (const s of company.sessions) {
    const insight = estimateInsights(
      s.answers.map((a) => ({ raw: a.raw, questionText: a.question.text }))
    );
    totalHours += insight.hoursPerWeek;

    const dept = (s.department || "Без отдела").trim();
    if (!deptMap.has(dept)) deptMap.set(dept, { sessions: 0, hours: 0, pains: [] });
    const d = deptMap.get(dept)!;
    d.sessions += 1;
    d.hours += insight.hoursPerWeek;

    const payload = s.report?.payload as any;
    if (!payload) continue;

    if (Array.isArray(payload.top_pains)) {
      for (const p of payload.top_pains) {
        const key = normPain(String(p));
        if (!key) continue;
        if (!painCounts.has(key)) painCounts.set(key, { text: String(p).trim(), count: 0 });
        painCounts.get(key)!.count += 1;
        d.pains.push(String(p).trim());
      }
    }

    if (Array.isArray(payload.limits)) {
      for (const l of payload.limits) {
        const v = String(l).trim();
        if (v) limitsSet.add(v);
      }
    }

    if (Array.isArray(payload.ai_solutions)) {
      for (const sol of payload.ai_solutions) {
        if (!sol || !sol.pain) continue;
        const key = `${normPain(String(sol.pain))}|${String(sol.how ?? "").trim().toLowerCase()}`;
        if (!solutionsMap.has(key)) {
          solutionsMap.set(key, {
            pain: String(sol.pain).trim(),
            how: String(sol.how ?? "").trim(),
            tools: String(sol.tools ?? "").trim(),
            effect: String(sol.expected_effect ?? sol.effect ?? "").trim(),
          });
        }
      }
    }
  }

  const topPains = Array.from(painCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const departments = Array.from(deptMap.entries())
    .map(([name, v]) => ({
      name,
      sessions: v.sessions,
      hoursPerWeek: v.hours,
      topPain: v.pains[0] || "—",
    }))
    .sort((a, b) => b.hoursPerWeek - a.hoursPerWeek);

  const completed = company.sessions.filter((s) => s.status === "completed").length;
  const completionRate =
    company.sessions.length > 0
      ? Math.round((completed / company.sessions.length) * 100)
      : 0;

  return {
    company: {
      name: company.name,
      code: company.code,
      industry: company.industry,
    },
    sessionsCount: company.sessions.length,
    completedCount: completed,
    completionRate,
    totalHoursPerWeek: totalHours,
    hourlyRateRub,
    estimatedMonthlySavingsRub: Math.round(totalHours * 4.33 * hourlyRateRub),
    topPains,
    departments,
    aiSolutions: Array.from(solutionsMap.values()).slice(0, 15),
    limits: Array.from(limitsSet).slice(0, 12),
  };
}
