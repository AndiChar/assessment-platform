"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type ExistingSession = {
  id: string;
  department: string;
  role: string;
  currentStep: number;
  companyName: string;
};

export default function StartPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [department, setDepartment] = useState("");
  const [role, setRole] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [existing, setExisting] = useState<ExistingSession | null>(null);

  useEffect(() => {
    fetch("/api/session/current", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.session) setExisting(data.session);
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!code.trim()) {
      setError("Укажи компанию (код или название) — это обязательное поле");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, department, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Не удалось создать сессию");
        return;
      }
      router.push(`/session/${data.sessionId}`);
    } catch {
      setError("Ошибка сети. Попробуй ещё раз.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ maxWidth: 560, margin: "60px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
      <h1>Начало аудита</h1>

      <div
        style={{
          margin: "16px 0 24px",
          padding: 16,
          background: "#f4f8ff",
          border: "1px solid #d6e4ff",
          borderRadius: 8,
          fontSize: 14,
          lineHeight: 1.5,
        }}
      >
        <p style={{ margin: "0 0 8px", fontWeight: 600 }}>
          ⏱ Опрос займёт около 15–20 минут (20–25 вопросов + 2–3 уточнения от ИИ)
        </p>

        <p style={{ margin: "0 0 8px" }}>
          <b>🤖 Опрос проводит ИИ-аудитор.</b> Он задаёт вопросы из проверенного пула,
          уточняет размытые ответы и сам формулирует дополнительные вопросы.
        </p>

        <p style={{ margin: "0 0 8px" }}>
          <b>📊 Отчёт формирует ИИ.</b> На основе ваших ответов ИИ составляет для
          руководителя обобщённый отчёт: боли, гипотезы автоматизации и предлагаемые
          решения — именно на этих гипотезах строится план внедрения ИИ в компании.
        </p>

        <p style={{ margin: "0 0 8px" }}>
          <b>🔒 Ваши сырые ответы никто не увидит.</b> Руководитель и коллеги не увидят,
          что именно вы написали — в отчёт попадают только обобщённые выводы
          (не дословные цитаты). Опрос анонимный: имя не спрашиваем.
        </p>

        <p style={{ margin: "0 0 8px" }}>
          <b>Первые 5 вопросов — самые важные.</b> Отвечайте максимально подробно:
          от этого зависит, какие уточнения задаст ИИ и насколько аудит будет
          про вашу конкретную работу. Если отвечать коротко («норм», «не знаю»),
          ИИ будет переспрашивать, пока не получит конкретику.
        </p>

        <p style={{ margin: 0 }}>
          Можно прервать и вернуться: прогресс сохраняется.
        </p>
      </div>

      {existing && (
        <div
          style={{
            marginBottom: 20,
            padding: 14,
            border: "1px solid #cce5ff",
            background: "#f0f8ff",
            borderRadius: 6,
          }}
        >
          <p style={{ margin: "0 0 8px 0", fontSize: 14 }}>
            У тебя есть незавершённая сессия:{" "}
            <b>{existing.department || "Отдел не указан"}</b> ·{" "}
            <b>{existing.role || "Должность не указана"}</b> (вопрос {existing.currentStep + 1})
          </p>
          <Link
            href={`/session/${existing.id}`}
            style={{ color: "#0070f3", fontWeight: 500 }}
          >
            Продолжить сессию →
          </Link>
          <button
            type="button"
            onClick={() => setExisting(null)}
            style={{
              marginLeft: 14,
              background: "transparent",
              border: "none",
              color: "#666",
              cursor: "pointer",
              textDecoration: "underline",
            }}
          >
            Скрыть и начать новую
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <label>
          Компания (код или название) <span style={{ color: "crimson" }}>*</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Обязательно: код или название компании"
            required
            style={{ display: "block", width: "100%", padding: 8, marginTop: 4 }}
          />
        </label>

        <label>
          Отдел
          <input
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Можно не указывать"
            style={{ display: "block", width: "100%", padding: 8, marginTop: 4 }}
          />
        </label>

        <label>
          Должность
          <input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Можно не указывать — будут общие вопросы"
            style={{ display: "block", width: "100%", padding: 8, marginTop: 4 }}
          />
        </label>

        {error && <p style={{ color: "crimson" }}>{error}</p>}

        <button
          type="submit"
          disabled={loading}
          style={{ padding: 10, fontSize: 16, cursor: "pointer" }}
        >
          {loading ? "Создаём сессию..." : "Начать аудит"}
        </button>
      </form>
    </main>
  );
}
