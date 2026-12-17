"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PoolQuestion } from "@/lib/questions";

export default function QuestionForm({
  sessionId,
  question,
}: {
  sessionId: string;
  question: PoolQuestion;
}) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim()) {
      setError("Напиши ответ, пожалуйста");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/session/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: question.id, raw: value }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Не удалось сохранить ответ");
        return;
      }
      setValue("");
      router.refresh();
    } catch {
      setError("Ошибка сети");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 16 }}
    >
      <h1 style={{ fontSize: 22, margin: 0 }}>{question.text}</h1>

      {question.type === "choice" && question.options && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {question.options.map((opt) => (
            <label key={opt} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                type="radio"
                name="answer"
                value={opt}
                checked={value === opt}
                onChange={(e) => setValue(e.target.value)}
              />
              {opt}
            </label>
          ))}
        </div>
      )}

      {question.type === "scale" && question.scale && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {question.scale.map((opt) => (
            <label key={opt} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                type="radio"
                name="answer"
                value={opt}
                checked={value === opt}
                onChange={(e) => setValue(e.target.value)}
              />
              {opt}
            </label>
          ))}
        </div>
      )}

      {question.type === "open" && (
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          rows={4}
          placeholder="Твой ответ..."
          style={{ padding: 10, fontFamily: "inherit", fontSize: 15 }}
        />
      )}

      {error && <p style={{ color: "crimson", margin: 0 }}>{error}</p>}

      <button
        type="submit"
        disabled={loading}
        style={{ padding: 10, fontSize: 16, cursor: "pointer" }}
      >
        {loading ? "Сохраняем..." : "Ответить"}
      </button>
    </form>
  );
}
