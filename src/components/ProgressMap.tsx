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
}: {
  currentTopic?: string;
  isCompleted?: boolean;
}) {
  let activeIdx = 0;
  if (isCompleted) {
    activeIdx = STAGES.length - 1;
  } else if (currentTopic) {
    const idx = STAGES.findIndex((s) => s.topics.includes(currentTopic));
    if (idx >= 0) activeIdx = idx;
  }

  return (
    <div style={{ display: "flex", gap: 6, margin: "16px 0 24px", flexWrap: "wrap" }}>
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
  );
}
