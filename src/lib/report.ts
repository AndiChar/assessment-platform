import { prisma } from "@/lib/db";
import { askOllama } from "@/lib/ollama";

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

  if (validAnswers.length < 3) {
    const payload = {
      insufficient_data: true,
      message:
        "Ваших ответов для аудита недостаточно. Отнеситесь, пожалуйста, к опросу серьёзнее: без конкретных ответов мы не сможем понять ваши боли и подготовить план автоматизации.",
      process_map:
        "Недостаточно данных: почти все вопросы пропущены или ответы слишком короткие.",
      top_pains: [],
      ai_hypotheses: [],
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
        `[${a.question.topic}] Вопрос ${i + 1}: ${a.question.text}\nОтвет: ${a.raw}`
    )
    .join("\n\n");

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
  "task_draft": [
    { "title": "название задачи", "role": "роль", "trigger": "триггер" }
  ],
  "limits": ["ограничение 1", "что нельзя отдавать ИИ и почему"]
}

Ответы сотрудника:
${transcript}
`.trim();

  const raw = await askOllama(
    [
      {
        role: "system",
        content:
          "Отвечай ТОЛЬКО валидным JSON-объектом на русском языке. Без markdown, без пояснений. Все текстовые значения внутри JSON — на русском.",
      },
      { role: "user", content: prompt },
    ],
    { timeoutMs: 120000, maxTokens: 1500 }
  );

  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Ollama did not return JSON");

  const payload = JSON.parse(jsonMatch[0]);

  return prisma.report.upsert({
    where: { sessionId: session.id },
    update: { payload },
    create: { sessionId: session.id, payload },
  });
}
