"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { PoolQuestion } from "@/lib/questions";
import { getQuickReplies } from "@/lib/quickReplies";
import { useSpeechRecognition } from "@/lib/useSpeechRecognition";

export default function QuestionForm({
  sessionId,
  question,
  isFollowUp,
  isAiFinal,
}: {
  sessionId: string;
  question: PoolQuestion;
  isFollowUp?: boolean;
  isAiFinal?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { listening, supported, start, stop } = useSpeechRecognition();

  const [hint, setHint] = useState("");
  const [hintLoading, setHintLoading] = useState(false);

  useEffect(() => {
    if (question.type === "open") {
      textareaRef.current?.focus();
    }
  }, [question.id, question.type]);

  useEffect(() => {
    let cancelled = false;
    setHint("");
    setHintLoading(true);
    fetch(`/api/session/${sessionId}/hint`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questionId: question.id,
        questionText: question.text,
        isFollowUp: Boolean(isFollowUp),
        isAiFinal: Boolean(isAiFinal),
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d.hint) setHint(d.hint);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setHintLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId, question.id, question.text, isFollowUp, isAiFinal]);

  const quickReplies =
    question.type === "open" && !isFollowUp && !isAiFinal
      ? getQuickReplies(question)
      : [];

  function toggleChip(chip: string) {
    setValue((prev) => {
      const lowerPrev = prev.toLowerCase();
      const lowerChip = chip.toLowerCase();
      if (lowerPrev.includes(lowerChip)) {
        const escaped = chip.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const re = new RegExp(`(^|;\\s*)${escaped}(?=;|$)`, "i");
        return prev
          .replace(re, "")
          .replace(/^;\s*/, "")
          .replace(/;\s*$/, "")
          .trim();
      }
      const trimmed = prev.trim();
      return trimmed ? `${trimmed}; ${chip}` : chip;
    });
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
      setValue("");
      router.refresh();
    } catch {
      setError("Ошибка сети");
    } finally {
      setLoading(false);
    }
  }

  async function submitAnswer() {
    const answer = question.type === "open" ? value.trim() : value;
    if (!answer.trim()) {
      setError("Выбери вариант или напиши ответ");
      return;
    }
    await sendAnswer(answer);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitAnswer();
  }

  async function handleSkip() {
    await sendAnswer("[пропущено]");
  }

  function handleMic() {
    if (listening) {
      stop();
    } else {
      start((fullText) => setValue(fullText), value);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 16 }}
    >
      <style>{`
        @keyframes ap-spin { to { transform: rotate(360deg); } }
        @keyframes ap-fill { 0% { width: 0%; } 100% { width: 100%; } }
      `}</style>

      {isAiFinal ? (
        <span
          style={{
            alignSelf: "flex-start",
            fontSize: 12,
            padding: "3px 8px",
            borderRadius: 999,
            background: "#f3e8ff",
            border: "1px solid #d8b4fe",
            color: "#6b21a8",
            fontWeight: 500,
          }}
        >
          Уточняющий вопрос от ИИ-аудитора
        </span>
      ) : isFollowUp ? (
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
      ) : null}

      <h1 style={{ fontSize: 22, margin: 0 }}>{question.text}</h1>

      {(hintLoading || hint) && question.type === "open" && (
        <div
          style={{
            padding: 12,
            borderRadius: 8,
            background: "#f7f7fb",
            border: "1px dashed #d0d0e0",
            opacity: 0.55,
            fontStyle: "italic",
            fontSize: 14,
            color: "#333",
          }}
        >
          <div style={{ fontSize: 11, color: "#666", marginBottom: 4, fontStyle: "normal" }}>
            {hintLoading
              ? "ИИ подбирает пример ответа с учётом ваших прошлых ответов…"
              : "Пример ответа (ИИ опирается на ваши предыдущие ответы)"}
          </div>
          {hint && <div>{hint}</div>}
          {hint && (
            <button
              type="button"
              onClick={() => setValue(hint)}
              style={{
                marginTop: 8,
                background: "transparent",
                border: "none",
                color: "#0070f3",
                cursor: "pointer",
                fontSize: 12,
                fontStyle: "normal",
              }}
            >
              Вставить в поле →
            </button>
          )}
        </div>
      )}

      {question.type === "choice" && question.options && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {question.options.map((opt, idx) => (
            <label key={opt} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                type="radio"
                name="answer"
                value={opt}
                autoFocus={idx === 0}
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
          {question.scale.map((opt, idx) => (
            <label key={opt} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                type="radio"
                name="answer"
                value={opt}
                autoFocus={idx === 0}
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
                Быстрый выбор (клик добавляет текст в поле, можно редактировать):
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {quickReplies.map((chip) => {
                  const active = value.toLowerCase().includes(chip.toLowerCase());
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
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submitAnswer();
              }
            }}
            rows={4}
            autoFocus
            placeholder={
              isAiFinal
                ? "Ответьте конкретнее на уточнение ИИ…"
                : isFollowUp
                ? "Напиши уточнение..."
                : "Можно сразу печатать. Enter — отправить, Shift+Enter — новая строка."
            }
            style={{ padding: 10, fontFamily: "inherit", fontSize: 15 }}
          />

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <button
              type="button"
              onClick={handleMic}
              disabled={!supported}
              title={supported ? "Голосовой ввод" : "Браузер не поддерживает голосовой ввод"}
              style={{
                padding: "6px 10px",
                borderRadius: 999,
                border: listening ? "1px solid #d93025" : "1px solid #ccc",
                background: listening ? "#ffecec" : "#fff",
                color: listening ? "#d93025" : "#333",
                fontSize: 13,
                cursor: supported ? "pointer" : "not-allowed",
                opacity: supported ? 1 : 0.5,
              }}
            >
              {listening ? "⏹ Стоп" : "🎤 Голосом"}
            </button>
            {listening && (
              <span style={{ fontSize: 12, color: "#d93025" }}>Идёт запись...</span>
            )}
            {!supported && (
              <span style={{ fontSize: 12, color: "#888" }}>
                Голосовой ввод не поддерживается в этом браузере
              </span>
            )}
          </div>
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
          <div style={{ height: 5, background: "#e8eef8", borderRadius: 3, overflow: "hidden" }}>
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
