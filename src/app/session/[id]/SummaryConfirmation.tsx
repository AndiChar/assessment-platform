"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Feedback = {
  agrees: boolean;
  comment: string;
  createdAt: string;
} | null;

export default function SummaryConfirmation({
  sessionId,
  feedback,
}: {
  sessionId: string;
  feedback?: Feedback;
}) {
  const router = useRouter();
  const [agrees, setAgrees] = useState<boolean>(feedback?.agrees ?? true);
  const [comment, setComment] = useState(feedback?.comment ?? "");
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(Boolean(feedback));
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/session/${sessionId}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agrees, comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Не удалось сохранить");
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setError("Ошибка сети");
    } finally {
      setLoading(false);
    }
  }

  if (saved) {
    return (
      <div
        style={{
          marginTop: 24,
          padding: 14,
          background: "#e6f4ea",
          border: "1px solid #b7e1cd",
          borderRadius: 8,
        }}
      >
        <p style={{ margin: 0, fontWeight: 600 }}>Спасибо, ваш отзыв учтён</p>
        <p style={{ margin: "4px 0 0", fontSize: 14 }}>
          {feedback?.agrees ?? agrees
            ? "Вы согласились со сводкой."
            : "Вы отметили, что хотите дополнить сводку."}
          {feedback?.comment
            ? ` Комментарий: ${feedback.comment}`
            : comment
            ? ` Комментарий: ${comment}`
            : ""}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        marginTop: 24,
        padding: 16,
        border: "1px solid #d6e4ff",
        background: "#f4f8ff",
        borderRadius: 8,
      }}
    >
      <h2 style={{ fontSize: 17, marginTop: 0 }}>Согласны ли вы с этой сводкой?</h2>
      <p style={{ fontSize: 14, color: "#555", marginTop: 4 }}>
        Если что-то важно добавить или уточнить — напишите ниже. Это поможет
        точнее подготовить план автоматизации.
      </p>

      <div style={{ display: "flex", gap: 16, margin: "12px 0" }}>
        <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <input type="radio" checked={agrees} onChange={() => setAgrees(true)} />
          Согласен(на)
        </label>
        <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <input type="radio" checked={!agrees} onChange={() => setAgrees(false)} />
          Хочу дополнить
        </label>
      </div>

      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        placeholder="Что бы вы добавили или уточнили?"
        style={{ width: "100%", padding: 8, fontFamily: "inherit", fontSize: 14 }}
      />

      {error && <p style={{ color: "crimson" }}>{error}</p>}

      <button
        type="submit"
        disabled={loading}
        style={{
          marginTop: 10,
          padding: "8px 14px",
          fontSize: 15,
          cursor: "pointer",
        }}
      >
        {loading ? "Сохраняем..." : "Отправить"}
      </button>
    </form>
  );
}
