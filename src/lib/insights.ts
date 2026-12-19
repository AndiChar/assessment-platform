export type InsightResult = {
  hoursPerWeek: number;
  topAreas: string[];
  message: string;
};

const AREA_KEYWORDS: Record<string, string[]> = {
  "согласования": ["согласован", "подпис", "визир", "утвержд"],
  "отчёты": ["отчёт", "отчет", "сводк", "таблиц", "свод"],
  "ручной ввод": ["вручную", "ручн", "перенос", "копир", "перепечат"],
  "поиск информации": ["ищу", "поиск", "найти", "переписк", "старые письма"],
  "проверка документов": ["проверк", "сверк", "ошибк", "передел"],
  "коммуникации": ["звонк", "сообщен", "почт", "мессенджер", "прерыва"],
};

function countMatches(text: string, words: string[]): number {
  const lower = text.toLowerCase();
  return words.reduce((acc, w) => acc + (lower.includes(w) ? 1 : 0), 0);
}

export function estimateInsights(
  answers: { raw: string; questionText?: string }[]
): InsightResult {
  const valid = answers.filter(
    (a) => a.raw.trim() && a.raw.trim() !== "[пропущено]"
  );

  const scores: Record<string, number> = {};
  for (const [area, words] of Object.entries(AREA_KEYWORDS)) {
    scores[area] = 0;
  }

  let totalLength = 0;

  for (const a of valid) {
    const text = `${a.questionText ?? ""} ${a.raw}`;
    totalLength += a.raw.length;
    for (const [area, words] of Object.entries(AREA_KEYWORDS)) {
      scores[area] += countMatches(text, words);
    }
  }

  const sorted = Object.entries(scores)
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1]);

  const topAreas = sorted.slice(0, 3).map(([area]) => area);

  // Простая эвристика: чем больше и подробнее ответы, тем выше оценка
  const baseHours = Math.min(20, Math.round(valid.length * 0.6 + totalLength / 800));
  const hoursPerWeek = valid.length === 0 ? 0 : Math.max(1, baseHours);

  const message =
    valid.length === 0
      ? "Пока мало данных для оценки. Ответьте на несколько вопросов подробнее."
      : topAreas.length > 0
      ? `Потенциал автоматизации: ~${hoursPerWeek} ч/нед. Основные зоны: ${topAreas.join(", ")}.`
      : `Потенциал автоматизации: ~${hoursPerWeek} ч/нед.`;

  return { hoursPerWeek, topAreas, message };
}
