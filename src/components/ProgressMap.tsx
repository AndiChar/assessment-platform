const STAGES = [
  { id: "block1", label: "Общий", topics: ["real_day", "time_sinks", "automation"] },
  { id: "block2", label: "Документы", topics: ["documents"] },
  { id: "block3", label: "Коммуникации", topics: ["communications"] },
  { id: "block4", label: "Отчётность", topics: ["reporting"] },
  { id: "block5", label: "Специфика роли", topics: ["role_specific"] },
  { id: "final", label: "Итог", topics: ["__done__"] },
];

export default function ProgressMap({
  currentTopic,
  isCompleted,
  currentStep,
  totalQuestions,
}: {
  currentTopic?: string;
  isCompleted?: boolean;
  currentStep?: number;
  totalQuestions?: number;
}) {
  let activeIdx = 0;
  if (isCompleted) activeIdx = STAGES.length - 1;
  else if (currentTopic) {
    const idx = STAGES.findIndex((s) => s.topics.includes(currentTopic));
    if (idx >= 0) activeIdx = idx;
  }

  const total = totalQuestions ?? 0;
  const done = currentStep ?? 0;
  const percent = isCompleted ? 100 : total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  const remaining = total > 0 ? Math.max(0, total - done) : 0;

  return (
    <div style={{ margin: "16px 0 24px" }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {STAGES.map((stage, idx) => {
          const isDone = idx < activeIdx || isCompleted;
          const isCurrent = idx === activeIdx && !isCompleted;
          return (
            <div
              key={stage.id}
              style={{
                padding: "4px 10px",
                borderRadius: 999,
                fontSize: 12,
                border: "1px solid #ddd",
                background: isDone ? "#e6f4ea" : isCurrent ? "#0070f3" : "#fafafa",
                color: isCurrent ? "#fff" : isDone ? "#137333" : "#666",
                fontWeight: isCurrent ? 600 : 400,
              }}
            >
              {idx + 1}. {stage.label}
            </div>
          );
        })}
      </div>

      {total > 0 && (
        <div style={{ marginTop: 10 }}>
          <div style={{ height: 6, background: "#e8eef8", borderRadius: 3, overflow: "hidden" }}>
            <div
              style={{
                height: 6,
                width: `${percent}%`,
                background: "#0070f3",
                borderRadius: 3,
                transition: "width 0.4s ease",
              }}
            />
          </div>
          <div style={{ fontSize: 12, color: "#777", marginTop: 4 }}>
            Прогресс: {percent}% · осталось {remaining} вопросов
          </div>
        </div>
      )}
    </div>
  );
}
