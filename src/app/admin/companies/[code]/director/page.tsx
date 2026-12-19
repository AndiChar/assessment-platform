import { notFound } from "next/navigation";
import Link from "next/link";
import { buildDirectorReport } from "@/lib/directorReport";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function DirectorReportPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const report = await buildDirectorReport(decodeURIComponent(code));
  if (!report) notFound();

  return (
    <main style={{ maxWidth: 960, margin: "40px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <h1>Отчёт для директора: {report.company.name}</h1>
        <div style={{ display: "flex", gap: 12 }}>
          <PrintButton />
          <Link
            href={`/admin/companies/${encodeURIComponent(report.company.code)}`}
            style={{ alignSelf: "center", color: "#666", fontSize: 14 }}
          >
            ← К компании
          </Link>
        </div>
      </div>

      <div
        style={{
          marginTop: 20,
          padding: 16,
          background: "#f4f8ff",
          border: "1px solid #d6e4ff",
          borderRadius: 8,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 12, color: "#666" }}>Сессий / завершено</div>
          <div style={{ fontSize: 20, fontWeight: 600 }}>
            {report.sessionsCount} / {report.completedCount} ({report.completionRate}%)
          </div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: "#666" }}>Потенциал экономии</div>
          <div style={{ fontSize: 20, fontWeight: 600 }}>
            ~{report.totalHoursPerWeek} ч/нед
          </div>
          <div style={{ fontSize: 12, color: "#666" }}>
            ≈ {report.estimatedMonthlySavingsRub.toLocaleString("ru-RU")} ₽/мес при {report.hourlyRateRub.toLocaleString("ru-RU")} ₽/ч
          </div>
        </div>
      </div>

      <section style={{ marginTop: 28 }}>
        <h2>Топ болей организации (по частоте упоминаний)</h2>
        {report.topPains.length === 0 && <p>Пока нет данных.</p>}
        <ol>
          {report.topPains.map((p, i) => (
            <li key={i}>
              {p.text} <b>({p.count})</b>
            </li>
          ))}
        </ol>
      </section>

      <section style={{ marginTop: 28 }}>
        <h2>Отделы: где больше всего рутины</h2>
        {report.departments.length === 0 && <p>Пока нет данных.</p>}
        {report.departments.map((d) => (
          <div key={d.name} style={{ marginBottom: 10, padding: 12, border: "1px solid #eee", borderRadius: 8 }}>
            <b>{d.name}</b> — сессий: {d.sessions}, ~{d.hoursPerWeek} ч/нед
            <div style={{ fontSize: 13, color: "#555" }}>Ключевая боль: {d.topPain}</div>
          </div>
        ))}
      </section>

      <section style={{ marginTop: 28 }}>
        <h2>Предлагаемые решения ИИ</h2>
        {report.aiSolutions.length === 0 && <p>Пока нет данных.</p>}
        {report.aiSolutions.map((s, i) => (
          <div key={i} style={{ marginBottom: 14, padding: 14, border: "1px solid #e0e0e0", borderRadius: 8, background: "#fafafa" }}>
            <div style={{ fontWeight: 600 }}>{s.pain}</div>
            <div style={{ marginTop: 4 }}><b>Как:</b> {s.how}</div>
            <div style={{ marginTop: 4 }}><b>Инструменты:</b> {s.tools || "—"}</div>
            <div style={{ marginTop: 4 }}><b>Эффект:</b> {s.effect || "—"}</div>
          </div>
        ))}
      </section>

      <section style={{ marginTop: 28 }}>
        <h2>Ограничения и риски</h2>
        <ul>
          {report.limits.length ? report.limits.map((l, i) => <li key={i}>{l}</li>) : <li>Пока нет данных</li>}
        </ul>
      </section>
    </main>
  );
}
