export default function EngagementBanner({
  step,
  total,
  isCompleted,
  isFinalAi,
}: {
  step: number;
  total: number;
  isCompleted?: boolean;
  isFinalAi?: boolean;
}) {
  if (isCompleted) return null;
  const current = step + 1;
  const remaining = Math.max(0, total - step);
  let text = "";

  if (isFinalAi) {
    text =
      "Финальный вопрос от ИИ: расскажите про оставшиеся боли и раздражение — это поможет точнее собрать план автоматизации.";
  } else if (current <= 5) {
    text =
      "Первые 5 вопросов — фундамент аудита. Чем подробнее ответы, тем меньше уточнений задаст ИИ и тем точнее будет аудит под вашу работу.";
  } else if (current === 15) {
    text =
      "Микро-вызов: назовите 3 задачи, которые бесят больше всего — даже если кажутся мелочью.";
  } else if (remaining <= 5 && remaining > 0) {
    text = `Финишная прямая: осталось ${remaining} вопросов. В конце ИИ задаст пару финальных вопросов про боли.`;
  } else {
    const hints = [
      "Пишите конкретные примеры: что делали, в какой программе, сколько времени заняло.",
      "Можно жаловаться — это полезно: чем больше болей, тем точнее план автоматизации.",
      "Не бойтесь писать много: развёрнутый ответ снижает число уточнений.",
      "Укажите частоту: ежедневно, еженедельно или раз в месяц.",
    ];
    text = hints[step % hints.length];
  }

  return (
    <div
      style={{
        margin: "12px 0",
        padding: "10px 14px",
        background: "#fffbe6",
        border: "1px solid #ffe58f",
        borderRadius: 8,
        fontSize: 13,
        color: "#614700",
      }}
    >
      {text}
    </div>
  );
}
