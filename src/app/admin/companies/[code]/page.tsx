import { notFound } from "next/navigation";
import Link from "next/link";
import { buildCompanyReport } from "@/lib/companyReport";

export const dynamic = "force-dynamic";

export default async function CompanyReportPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const report = await buildCompanyReport(code);

  if (!report) notFound();

  return (
    <main
      style={{
        maxWidth: 900,
        margin: "40px auto",
        padding: "0 20px",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 12 }}>
        <h1>Сводка по компании: {report.company.name}</h1>
        <div style={{ display: "flex", gap: 12 }}>
          <a
            href={`/api/report/export?companyCode=${report.company.code}`}
            style={{
              padding: "8px 12px",
              background: "#0070f3",
              color: "#fff",
              borderRadius: 6,
              textDecoration: "none",
              fontSize: 14,
            }}
          >
            Скачать DOCX
          </a>
          <Link
            href={`/admin/print/company/${report.company.code}`}
            target="_blank"
            style={{
              padding: "8px 12px",
              border: "1px solid #0070f3",
              color: "#0070f3",
              borderRadius: 6,
              textDecoration: "none",
              fontSize: 14,
            }}
          >
            Печать / PDF
          </Link>
          <Link href="/admin/reports" style={{ color: "#666", fontSize: 14, alignSelf: "center" }}>
            ← Все сессии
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
          <div style={{ fontSize: 12, color: "#666" }}>Сессий всего / завершено</div>
          <div style={{ fontSize: 20, fontWeight: 600 }}>
            {report.sessionsCount} / {report.completedCount}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: "#666" }}>Оценка потенциала</div>
          <div style={{ fontSize: 20, fontWeight: 600 }}>
            ~{report.totalEstimatedHours} ч/нед
          </div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: "#666" }}>Отделы</div>
          <div style={{ fontSize: 14 }}>{report.departments.join(", ") || "—"}</div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: "#666" }}>Роли</div>
          <div style={{ fontSize: 14 }}>{report.roles.join(", ") || "—"}</div>
        </div>
      </div>

      <section style={{ marginTop: 28 }}>
        <h2>Ключевые боли</h2>
        <ul>
          {report.topPains.length ? (
            report.topPains.map((p, i) => <li key={i}>{p}</li>)
          ) : (
            <li>Пока нет данных</li>
          )}
        </ul>
      </section>

      <section style={{ marginTop: 24 }}>
        <h2>Где ИИ может помочь</h2>
        <ul>
          {report.aiHypotheses.length ? (
            report.aiHypotheses.map((h, i) => <li key={i}>{h}</li>)
          ) : (
            <li>Пока нет данных</li>
          )}
        </ul>
      </section>

      <section style={{ marginTop: 24 }}>
        <h2>Черновик задачника</h2>
        <ul>
          {report.taskDraft.length ? (
            report.taskDraft.map((t, i) => (
              <li key={i}>
                <b>{t.title}</b> — роль: {t.role}, триггер: {t.trigger || "—"}
              </li>
            ))
          ) : (
            <li>Пока нет данных</li>
          )}
        </ul>
      </section>

      <section style={{ marginTop: 24 }}>
        <h2>Ограничения</h2>
        <ul>
          {report.limits.length ? (
            report.limits.map((l, i) => <li key={i}>{l}</li>)
          ) : (
            <li>Пока нет данных</li>
          )}
        </ul>
      </section>
    </main>
  );
}
