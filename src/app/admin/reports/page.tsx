import { prisma } from "@/lib/db";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const [sessions, companies] = await Promise.all([
    prisma.session.findMany({
      orderBy: { createdAt: "desc" },
      include: { company: true, report: true, answers: true },
    }),
    prisma.company.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <main style={{ maxWidth: 960, margin: "40px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <h1>Анкеты и отчёты (Admin)</h1>
        <Link href="/start" style={{ color: "#0070f3" }}>← К старту аудита</Link>
      </div>

      <div style={{ marginTop: 16 }}>
        <h2 style={{ fontSize: 16 }}>Компании</h2>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {companies.map((c) => (
            <Link
              key={c.id}
              href={`/admin/companies/${c.code}`}
              style={{
                padding: "6px 12px",
                border: "1px solid #0070f3",
                borderRadius: 6,
                color: "#0070f3",
                textDecoration: "none",
                fontSize: 14,
              }}
            >
              {c.name} ({c.code})
            </Link>
          ))}
        </div>
      </div>

      <p style={{ color: "#555", marginTop: 20 }}>
        Всего сессий: <b>{sessions.length}</b>. Завершённых с отчётом:{" "}
        <b>{sessions.filter((s) => s.report).length}</b>.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 24 }}>
        {sessions.map((s) => {
          const payload = s.report?.payload as any;
          return (
            <div key={s.id} style={{ border: "1px solid #e0e0e0", borderRadius: 8, padding: 16, background: "#fafafa" }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <div>
                  <b>{s.company.name}</b> · {s.department} · {s.role}
                  <div style={{ fontSize: 12, color: "#777", marginTop: 2 }}>
                    ID: {s.id} · создана: {new Date(s.createdAt).toLocaleString("ru-RU")}
                  </div>
                </div>
                <div style={{ fontSize: 13 }}>
                  Статус: <b style={{ color: s.status === "completed" ? "#137333" : "#b06000" }}>{s.status}</b> · Ответов: {s.answers.length}
                </div>
              </div>

              {payload && (
                <div style={{ marginTop: 12, fontSize: 14 }}>
                  <p style={{ margin: "6px 0" }}><b>Боли:</b> {(payload.top_pains ?? []).join("; ")}</p>
                  <p style={{ margin: "6px 0" }}><b>Гипотезы ИИ:</b> {(payload.ai_hypotheses ?? []).join("; ")}</p>
                  <details style={{ marginTop: 8 }}>
                    <summary style={{ cursor: "pointer", color: "#0070f3" }}>Полный JSON отчёта</summary>
                    <pre style={{ background: "#fff", padding: 12, borderRadius: 6, overflowX: "auto", fontSize: 12, border: "1px solid #eee" }}>
                      {JSON.stringify(payload, null, 2)}
                    </pre>
                  </details>
                </div>
              )}

              <div style={{ marginTop: 12, display: "flex", gap: 12, flexWrap: "wrap", fontSize: 13 }}>
                <Link href={`/session/${s.id}`} style={{ color: "#0070f3" }}>Открыть сессию</Link>
                {s.report && (
                  <a href={`/api/report/export?sessionId=${s.id}`} style={{ color: "#0070f3" }}>Скачать DOCX</a>
                )}
                {s.report && (
                  <Link href={`/admin/print/session/${s.id}`} target="_blank" style={{ color: "#0070f3" }}>Печать / PDF</Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
