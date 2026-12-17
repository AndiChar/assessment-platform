"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const DEPARTMENTS = [
  "Продажи",
  "Бухгалтерия",
  "HR",
  "Маркетинг",
  "Производство",
  "Логистика",
  "ИТ",
  "Администрация",
];

const ROLES = [
  "Руководитель отдела",
  "Специалист",
  "Менеджер",
  "Бухгалтер",
  "HR-специалист",
  "Аналитик",
];

export default function StartPage() {
  const router = useRouter();
  const [code, setCode] = useState("DEMO");
  const [department, setDepartment] = useState("");
  const [role, setRole] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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
    <main style={{ maxWidth: 520, margin: "60px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
      <h1>Начало аудита</h1>
      <p style={{ color: "#555" }}>
        Анонимно. Укажи только компанию, отдел и должность — ФИО не нужно.
      </p>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 24 }}>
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
