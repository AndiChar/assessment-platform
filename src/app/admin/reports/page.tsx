import { prisma } from "@/lib/db";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const sessions = await prisma.session.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      company: true,
      report: true,
      answers: true,
    },
  });

  return (
    <main
      style={{
        maxWidth: 960,
        margin: "40px auto",
        padding: "0 20px",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <h1>Анкеты и отчёты (Admin)</h1>
        <Link href="/start" style={{ color: "#0070f3" }}>
          ← К старту аудита
        </Link>
      </div>

      <p style={{ color: "#555" }}>
        Всего сессий: <b>{sessions.length}</b>. Завершённых с отчётом:{" "}
        <b>{sessions.filter((s) => s.report).length}</b>.
      </p>

      {sessions.length === 0 && (
        <p style={{ marginTop: 24, color: "#888" }}>
          Пока нет ни одной сессии. Пройди аудит на <Link href="/start">/start</Link>.
        </p>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 24 }}>
        {sessions.map((s) => {
          const payload = s.report?.payload as any;
          return (
            <div
              key={s.id}
              style={{
                border: "1px solid #e0e0e0",
                borderRadius: 8,
                padding: 16,
                background: "#fafafa",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <div>
                  <b>{s.company.name}</b> · {s.department} · {s.role}
                  <div style={{ fontSize: 12, color: "#777", marginTop: 2 }}>
                    ID: {s.id} · создана: {new Date(s.createdAt).toLocaleString("ru-RU")}
                  </div>
                </div>
                <div style={{ fontSize: 13 }}>
                  Статус:{" "}
                  <b style={{ color: s.status === "completed" ? "#137333" : "#b06000" }}>
                    {s.status}
                  </b>{" "}
                  · Ответов: {s.answers.length}
                </div>
              </div>

              {payload ? (
                <div style={{ marginTop: 12, fontSize: 14 }}>
                  <p style={{ margin: "6px 0" }}>
                    <b>Боли:</b> {(payload.top_pains ?? []).join("; ")}
                  </p>
                  <p style={{ margin: "6px 0" }}>
                    <b>Гипотезы ИИ:</b> {(payload.ai_hypotheses ?? []).join("; ")}
                  </p>
                  <p style={{ margin: "6px 0" }}>
                    <b>Ограничения:</b> {(payload.limits ?? []).join("; ")}
                  </p>
                  <details style={{ marginTop: 8 }}>
                    <summary style={{ cursor: "pointer", color: "#0070f3" }}>
                      Показать полный JSON отчёта
                    </summary>
                    <pre
                      style={{
                        background: "#fff",
                        padding: 12,
                        borderRadius: 6,
                        overflowX: "auto",
                        fontSize: 12,
                        border: "1px solid #eee",
                      }}
                    >
                      {JSON.stringify(payload, null, 2)}
                    </pre>
                  </details>
                </div>
              ) : (
                <p style={{ marginTop: 10, color: "#888", fontSize: 13 }}>
                  Отчёт ещё не сформирован (сессия не завершена или Ollama не ответила).
                </p>
              )}

              <div style={{ marginTop: 10 }}>
                <Link
                  href={`/session/${s.id}`}
                  style={{ fontSize: 13, color: "#0070f3" }}
                >
                  Открыть сессию →
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
