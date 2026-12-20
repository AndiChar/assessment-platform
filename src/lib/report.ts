import { prisma } from "@/lib/db";
import { askOllama } from "@/lib/ollama";

function trimAnswer(s: string, max = 450) {
  const t = s.trim();
  return t.length > max ? t.slice(0, max) + "…" : t;
}

export async function generateSessionReport(sessionId: string) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: {
      company: true,
      answers: {
        orderBy: { createdAt: "asc" },
        include: { question: true },
      },
    },
  });

  if (!session) throw new Error("Session not found");

  const validAnswers = session.answers.filter(
    (a) => a.raw.trim() && a.raw.trim() !== "[пропущено]"
  );
  const totalChars = validAnswers.reduce((acc, a) => acc + a.raw.trim().length, 0);

  // Если почти ничего не ответили — не выдумываем отчёт, завершаем мгновенно
  if (validAnswers.length < 3 || totalChars < 80) {
    const payload = {
      insufficient_data: true,
      message:
        "Ваших ответов для аудита недостаточно. Отнеситесь, пожалуйста, к опросу серьёзнее: без конкретных ответов мы не сможем понять ваши боли и подготовить план автоматизации.",
      process_map:
        "Недостаточно данных: почти все вопросы пропущены или ответы слишком короткие.",
      top_pains: [],
      ai_hypotheses: [],
      ai_solutions: [],
      task_draft: [],
      limits: [],
    };

    return prisma.report.upsert({
      where: { sessionId: session.id },
      update: { payload },
      create: { sessionId: session.id, payload },
    });
  }

  const transcript = validAnswers
    .map(
      (a, i) =>
        `[${a.question.topic}] В${i + 1}: ${a.question.text}\nОтвет: ${trimAnswer(a.raw)}`
    )
    .join("\n\n")
    .slice(0, 7000);

  const prompt = `
Ты — аналитик, готовящий отчёт для руководителя компании по итогам анонимного аудита.
Компания: ${session.company.name}
Отдел: ${session.department || "не указан"}
Должность респондента: ${session.role || "не указана"}

Ниже ответы сотрудника. Сформируй строго валидный JSON на русском языке без markdown-разметки и без текста до/после JSON.
Формат JSON:
{
  "process_map": "краткое описание реальных процессов и рутины (2-3 предложения)",
  "top_pains": ["боль 1", "боль 2", "боль 3"],
  "ai_hypotheses": ["гипотеза 1: где ИИ закрывает боль", "гипотеза 2"],
  "ai_solutions": [
    {
      "pain": "конкретная боль",
      "how": "кратко (1-2 предложения), как автоматизировать",
      "tools": "инструменты/подходы",
      "expected_effect": "ожидаемый эффект"
    }
  ],
  "task_draft": [
    { "title": "название задачи", "role": "роль", "trigger": "триггер" }
  ],
  "limits": ["ограничение 1", "что нельзя отдавать ИИ и почему"]
}
В ai_solutions дай не более 4 самых важных решений, пиши конкретно и кратко.

Ответы сотрудника:
${transcript}
`.trim();

  const raw = await askOllama(
    [
      {
        role: "system",
        content:
          "Отвечай ТОЛЬКО валидным JSON-объектом на русском языке. Без markdown, без пояснений. Все текстовые значения внутри JSON — на русском. Пиши ёмко.",
      },
      { role: "user", content: prompt },
    ],
    { timeoutMs: 240000, maxTokens: 2200, think: false }
  );

  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Ollama did not return JSON");

  let payload: any;
  try {
    payload = JSON.parse(jsonMatch[0]);
  } catch {
    // Попытка убрать висячие запятые перед закрывающей скобкой
    const cleaned = jsonMatch[0]
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/[\u0000-\u001F]+/g, " ");
    payload = JSON.parse(cleaned);
  }

  if (!Array.isArray(payload.ai_solutions)) payload.ai_solutions = [];
  if (!Array.isArray(payload.top_pains)) payload.top_pains = [];
  if (!Array.isArray(payload.ai_hypotheses)) payload.ai_hypotheses = [];
  if (!Array.isArray(payload.task_draft)) payload.task_draft = [];
  if (!Array.isArray(payload.limits)) payload.limits = [];

  return prisma.report.upsert({
    where: { sessionId: session.id },
    update: { payload },
    create: { sessionId: session.id, payload },
  });
}
