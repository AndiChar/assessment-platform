import { notFound } from "next/navigation";
import Link from "next/link";
import { buildCompanyReport } from "@/lib/companyReport";

export const dynamic = "force-dynamic";

function GroupBlock({ title, id, groups }: { title: string; id: string; groups: any[] }) {
  return (
    <section id={id} style={{ marginTop: 28 }}>
      <h2>{title}</h2>
      {groups.length === 0 && <p>Нет данных</p>}
      {groups.map((g) => (
        <div key={g.key} style={{ marginTop: 12, padding: 14, border: "1px solid #e0e0e0", borderRadius: 8, background: "#fafafa" }}>
          <h3 style={{ margin: "0 0 8px" }}>
            {g.key} — сессий: {g.sessionsCount}, завершено: {g.completedCount}, ~{g.totalEstimatedHours} ч/нед
          </h3>
          <p style={{ margin: "4px 0" }}><b>Боли:</b> {g.topPains.join("; ") || "—"}</p>
          <p style={{ margin: "4px 0" }}><b>Решения ИИ:</b> {(g.aiSolutions ?? []).map((s: any) => s.pain).join("; ") || "—"}</p>
          <p style={{ margin: "4px 0" }}><b>Ограничения:</b> {g.limits.join("; ") || "—"}</p>
        </div>
      ))}
    </section>
  );
}

export default async function CompanyReportPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const report = await buildCompanyReport(decodeURIComponent(code));
  if (!report) notFound();

  return (
    <main style={{ maxWidth: 960, margin: "40px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 12 }}>
        <h1>Сводка по компании: {report.company.name}</h1>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <a
            href={`/api/report/export?companyCode=${encodeURIComponent(report.company.code)}`}
            style={{ padding: "8px 12px", background: "#0070f3", color: "#fff", borderRadius: 6, textDecoration: "none", fontSize: 14 }}
          >
            Скачать DOCX
          </a>
          <Link
            href={`/admin/companies/${encodeURIComponent(report.company.code)}/director`}
            style={{ padding: "8px 12px", border: "1px solid #7c3aed", color: "#7c3aed", borderRadius: 6, textDecoration: "none", fontSize: 14 }}
          >
            Отчёт для директора
          </Link>
          <Link href="/admin/reports" style={{ color: "#666", fontSize: 14, alignSelf: "center" }}>
            ← Все компании
          </Link>
        </div>
      </div>

      <div style={{ display: "flex", gap: 16, marginTop: 12, fontSize: 13 }}>
        <a href="#departments" style={{ color: "#0070f3" }}>По отделам</a>
        <a href="#roles" style={{ color: "#0070f3" }}>По ролям</a>
        <a href="#sessions" style={{ color: "#0070f3" }}>Анкеты</a>
        <a href="#solutions" style={{ color: "#0070f3" }}>Решения ИИ</a>
      </div>

      <div style={{ marginTop: 20, padding: 16, background: "#f4f8ff", border: "1px solid #d6e4ff", borderRadius: 8, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        <div>
          <div style={{ fontSize: 12, color: "#666" }}>Сессий / завершено</div>
          <div style={{ fontSize: 20, fontWeight: 600 }}>{report.sessionsCount} / {report.completedCount}</div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: "#666" }}>Потенциал автоматизации</div>
          <div style={{ fontSize: 20, fontWeight: 600 }}>~{report.totalEstimatedHours} ч/нед</div>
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
        <ul>{report.topPains.length ? report.topPains.map((p, i) => <li key={i}>{p}</li>) : <li>Пока нет данных</li>}</ul>
      </section>

      <section id="solutions" style={{ marginTop: 28 }}>
        <h2>Предлагаемые решения ИИ</h2>
        {report.aiSolutions.length === 0 && <p>Пока нет данных</p>}
        {report.aiSolutions.map((s, i) => (
          <div key={i} style={{ marginBottom: 14, padding: 14, border: "1px solid #e0e0e0", borderRadius: 8, background: "#fafafa" }}>
            <div style={{ fontWeight: 600 }}>{s.pain}</div>
            <div style={{ marginTop: 4 }}><b>Как:</b> {s.how}</div>
            <div style={{ marginTop: 4 }}><b>Инструменты:</b> {s.tools || "—"}</div>
            <div style={{ marginTop: 4 }}><b>Эффект:</b> {s.effect || "—"}</div>
          </div>
        ))}
      </section>

      <GroupBlock title="Разбивка по отделам" id="departments" groups={report.byDepartment} />
      <GroupBlock title="Разбивка по ролям" id="roles" groups={report.byRole} />

      <section id="sessions" style={{ marginTop: 28 }}>
        <h2>Анкеты (сессии) — {report.sessions.length}</h2>
        {report.sessions.length === 0 && <p>Пока нет сессий.</p>}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
          {report.sessions.map((s) => (
            <div key={s.id} style={{ border: "1px solid #e0e0e0", borderRadius: 8, padding: 12, background: "#fff", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <div>
                <b>{s.department}</b> · {s.role}
                <div style={{ fontSize: 12, color: "#777" }}>
                  {new Date(s.createdAt).toLocaleString("ru-RU")} · статус: {s.status} · ~{s.estimatedHours} ч/нед
                </div>
              </div>
              <div style={{ display: "flex", gap: 12, fontSize: 13, alignItems: "center" }}>
                <Link href={`/session/${s.id}`} style={{ color: "#0070f3" }}>Открыть</Link>
                {s.hasReport && <a href={`/api/report/export?sessionId=${s.id}`} style={{ color: "#0070f3" }}>Анкета DOCX</a>}
                {s.hasReport && <Link href={`/admin/print/session/${s.id}`} target="_blank" style={{ color: "#0070f3" }}>Анкета PDF</Link>}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
