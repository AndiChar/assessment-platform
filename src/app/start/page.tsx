"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const DEPARTMENTS = [
  "Продажи",
  "Бухгалтерия",
  "HR / Кадры",
  "Маркетинг",
  "Производство",
  "Логистика / Снабжение",
  "ПТО",
  "Сметный отдел",
  "Геодезия",
  "Проектный / земельный отдел",
  "Охрана труда",
  "ИТ",
  "Администрация",
];

const ROLES = [
  "Охрана труда",
  "Снабжение",
  "Бухгалтерия",
  "Кадры / офис-менеджер",
  "ПТО",
  "Сметный отдел",
  "Геодезия",
  "Проектный / земельный отделы",
  "Руководители (директора, главные)",
  "Руководитель отдела",
  "Специалист",
  "Менеджер",
];

type ExistingSession = {
  id: string;
  department: string;
  role: string;
  currentStep: number;
  companyName: string;
};

export default function StartPage() {
  const router = useRouter();
  const [code, setCode] = useState("DEMO");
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
          ⏱ Опрос займёт около 15–20 минут (25 вопросов в 5 блоках)
        </p>
        <p style={{ margin: "0 0 8px" }}>
          Это не формальный опрос «для галочки». Чем подробнее вы опишете реальные
          задачи, тем точнее мы поймём, какую рутину можно снять с вас и вашего отдела.
        </p>
        <p style={{ margin: 0 }}>
          Ответы анонимны: имя не спрашиваем, в отчёт уходит только обобщённая
          картина. Пожалуйста, отвечайте честно и развёрнуто — от этого зависит,
          какие задачи попадут в план автоматизации. Можно прервать и вернуться:
          прогресс сохраняется.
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
            У тебя есть незавершённая сессия: <b>{existing.department}</b> · <b>{existing.role}</b>{" "}
            (вопрос {existing.currentStep + 1})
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
          Код компании
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Например, DEMO"
            style={{ display: "block", width: "100%", padding: 8, marginTop: 4 }}
          />
        </label>

        <label>
          Отдел
          <input
            list="departments"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Выбери или впиши свой"
            style={{ display: "block", width: "100%", padding: 8, marginTop: 4 }}
          />
          <datalist id="departments">
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </label>

        <label>
          Должность
          <input
            list="roles"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Выбери или впиши свою"
            style={{ display: "block", width: "100%", padding: 8, marginTop: 4 }}
          />
          <datalist id="roles">
            {ROLES.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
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
