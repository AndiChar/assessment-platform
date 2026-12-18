"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PoolQuestion } from "@/lib/questions";
import { getQuickReplies } from "@/lib/quickReplies";

export default function QuestionForm({
  sessionId,
  question,
  isFollowUp,
}: {
  sessionId: string;
  question: PoolQuestion;
  isFollowUp?: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [details, setDetails] = useState("");
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const quickReplies =
    question.type === "open" && !isFollowUp ? getQuickReplies(question) : [];

  function toggleChip(chip: string) {
    setSelected((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
    );
  }

  function buildOpenAnswer() {
    const parts = [...selected];
    if (details.trim()) parts.push(details.trim());
    return parts.join("; ");
  }

  async function sendAnswer(raw: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/session/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: question.id, raw }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Не удалось сохранить ответ");
        return;
      }
      setSelected([]);
      setDetails("");
      setValue("");
      router.refresh();
    } catch {
      setError("Ошибка сети");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const answer = question.type === "open" ? buildOpenAnswer() : value;
    if (!answer.trim()) {
      setError("Выбери вариант или напиши ответ");
      return;
    }
    await sendAnswer(answer);
  }

  async function handleSkip() {
    await sendAnswer("[пропущено]");
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 16 }}
    >
      <style>{`
        @keyframes ap-spin {
          to { transform: rotate(360deg); }
        }
        @keyframes ap-fill {
          0% { width: 0%; }
          100% { width: 100%; }
        }
      `}</style>

      {isFollowUp && (
        <span
          style={{
            alignSelf: "flex-start",
            fontSize: 12,
            padding: "3px 8px",
            borderRadius: 999,
            background: "#fff3cd",
            border: "1px solid #ffe69c",
            color: "#664d03",
            fontWeight: 500,
          }}
        >
          Уточняющий вопрос по вашему ответу
        </span>
      )}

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
        <>
          {quickReplies.length > 0 && (
            <div>
              <p style={{ fontSize: 13, color: "#666", margin: "0 0 6px" }}>
                Быстрый выбор (можно несколько):
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {quickReplies.map((chip) => {
                  const active = selected.includes(chip);
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => toggleChip(chip)}
                      style={{
                        padding: "6px 10px",
                        borderRadius: 999,
                        border: active ? "1px solid #0070f3" : "1px solid #ccc",
                        background: active ? "#e7f0ff" : "#fff",
                        color: active ? "#0050c0" : "#333",
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={3}
            placeholder={
              isFollowUp
                ? "Напиши уточнение..."
                : "Добавь детали (необязательно, если выбрал(а) чипы)..."
            }
            style={{ padding: 10, fontFamily: "inherit", fontSize: 15 }}
          />
        </>
      )}

      {error && <p style={{ color: "crimson", margin: 0 }}>{error}</p>}

      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <button
          type="submit"
          disabled={loading}
          style={{
            padding: 10,
            fontSize: 16,
            cursor: loading ? "not-allowed" : "pointer",
            opacity: loading ? 0.8 : 1,
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          {loading ? (
            <>
              <span
                style={{
                  width: 16,
                  height: 16,
                  border: "2px solid #ccc",
                  borderTopColor: "#0070f3",
                  borderRadius: "50%",
                  animation: "ap-spin 0.8s linear infinite",
                }}
              />
              ИИ думает...
            </>
          ) : (
            "Ответить"
          )}
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={handleSkip}
          style={{
            background: "transparent",
            border: "none",
            color: "#888",
            fontSize: 13,
            textDecoration: "underline",
            cursor: loading ? "not-allowed" : "pointer",
          }}
        >
          Пропустить вопрос
        </button>
      </div>

      {loading && (
        <div style={{ marginTop: 4 }}>
          <div
            style={{
              height: 5,
              background: "#e8eef8",
              borderRadius: 3,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: 5,
                background: "#0070f3",
                borderRadius: 3,
                animation: "ap-fill 2s ease-in-out infinite",
              }}
            />
          </div>
          <p style={{ fontSize: 12, color: "#888", marginTop: 6 }}>
            Анализируем ответ, это может занять несколько секунд...
          </p>
        </div>
      )}
    </form>
  );
}
