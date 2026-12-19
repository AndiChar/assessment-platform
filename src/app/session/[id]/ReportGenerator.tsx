"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function ReportGenerator({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const startedRef = useRef(false);

  async function run() {
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/session/${sessionId}/report`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Не удалось сформировать отчёт");
        return;
      }
      router.refresh();
    } catch {
      setError("Ошибка сети при формировании отчёта");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!startedRef.current) {
      startedRef.current = true;
      run();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      style={{
        marginTop: 20,
        padding: 18,
        borderRadius: 8,
        background: "#f4f8ff",
        border: "1px solid #d6e4ff",
      }}
    >
      <style>{`
        @keyframes rg-fill {
          0% { width: 0%; }
          100% { width: 100%; }
        }
      `}</style>

      {loading ? (
        <>
          <p style={{ margin: 0, fontWeight: 600, fontSize: 15 }}>
            ИИ формирует итоговый отчёт…
          </p>
          <p style={{ margin: "6px 0 12px", fontSize: 13, color: "#555" }}>
            Это может занять до 2–3 минут. Пожалуйста, не закрывайте страницу.
          </p>
          <div style={{ height: 6, background: "#e0e8f5", borderRadius: 3, overflow: "hidden" }}>
            <div
              style={{
                height: 6,
                background: "#0070f3",
                borderRadius: 3,
                animation: "rg-fill 2.5s ease-in-out infinite",
              }}
            />
          </div>
        </>
      ) : error ? (
        <>
          <p style={{ margin: 0, fontWeight: 600, color: "crimson" }}>
            Не удалось сформировать отчёт
          </p>
          <p style={{ margin: "6px 0 12px", fontSize: 13, color: "#555" }}>{error}</p>
          <button
            type="button"
            onClick={run}
            style={{
              padding: "8px 14px",
              background: "#0070f3",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              cursor: "pointer",
              fontSize: 14,
            }}
          >
            Попробовать снова
          </button>
        </>
      ) : (
        <p style={{ margin: 0, fontSize: 14, color: "#555" }}>
          Подготовка отчёта…
        </p>
      )}
    </div>
  );
}
