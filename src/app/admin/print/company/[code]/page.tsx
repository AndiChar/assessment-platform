import { notFound } from "next/navigation";
import { buildCompanyReport } from "@/lib/companyReport";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function PrintCompanyPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const report = await buildCompanyReport(code);
  if (!report) notFound();

  return (
    <main style={{ maxWidth: 800, margin: "30px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
      <div style={{ marginBottom: 20 }}>
        <PrintButton />
      </div>
      <h1>Сводный отчёт: {report.company.name}</h1>
      <p><b>Код компании:</b> {report.company.code} · <b>Отрасль:</b> {report.company.industry ?? "—"}</p>
      <p><b>Сессий:</b> {report.sessionsCount} (завершено: {report.completedCount})</p>
      <p><b>Потенциал автоматизации:</b> ~{report.totalEstimatedHours} ч/нед</p>

      <h2>Ключевые боли</h2>
      <ul>{report.topPains.map((p, i) => <li key={i}>{p}</li>)}</ul>
      <h2>Где ИИ может помочь</h2>
      <ul>{report.aiHypotheses.map((h, i) => <li key={i}>{h}</li>)}</ul>
      <h2>Черновик задачника</h2>
      <ul>{report.taskDraft.map((t, i) => (
        <li key={i}><b>{t.title}</b> — роль: {t.role}, триггер: {t.trigger || "—"}</li>
      ))}</ul>
      <h2>Ограничения</h2>
      <ul>{report.limits.map((l, i) => <li key={i}>{l}</li>)}</ul>
    </main>
  );
}
