export type InsightResult = {
  hoursPerWeek: number;
  topAreas: string[];
  message: string;
};

const AREA_KEYWORDS: Record<string, string[]> = {
  "согласования": ["согласован", "подпис", "визир", "утвержд"],
  "отчёты": ["отчёт", "отчет", "сводк", "таблиц", "свод"],
  "ручной ввод": ["вручную", "ручн", "перенос", "копир", "перепечат", "забива"],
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

  if (valid.length === 0) {
    return {
      hoursPerWeek: 0,
      topAreas: [],
      message: "Пока мало данных для оценки. Ответьте на несколько вопросов подробнее.",
    };
  }

  const scores: Record<string, number> = {};
  for (const area of Object.keys(AREA_KEYWORDS)) scores[area] = 0;

  let totalPainHits = 0;

  for (const a of valid) {
    const text = `${a.questionText ?? ""} ${a.raw}`;
    for (const [area, words] of Object.entries(AREA_KEYWORDS)) {
      const hits = countMatches(text, words);
      scores[area] += hits;
      totalPainHits += hits;
    }
  }

  const sorted = Object.entries(scores)
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1]);
  const topAreas = sorted.slice(0, 3).map(([area]) => area);

  // Плотность «болевых» упоминаний на один ответ
  const density = totalPainHits / valid.length;

  // Консервативная эвристика: 1–5 часов/нед на одного сотрудника.
  // 5 — практический потолок для одной роли без глубокого аудита.
  const baseHours = Math.min(5, Math.max(1, Math.round(density * 1.5)));

  // Если ответов мало, снижаем оценку пропорционально
  const sessionFactor = valid.length < 10 ? valid.length / 10 : 1;
  const hoursPerWeek = Math.max(
    valid.length >= 3 ? 1 : 0,
    Math.round(baseHours * sessionFactor)
  );

  const message =
    topAreas.length > 0
      ? `Потенциал автоматизации: ~${hoursPerWeek} ч/нед. Основные зоны: ${topAreas.join(", ")}. Оценка ориентировочная, уточняется по итогам глубокого аудита.`
      : `Потенциал автоматизации: ~${hoursPerWeek} ч/нед. Оценка ориентировочная.`;

  return { hoursPerWeek, topAreas, message };
}
