import { askOllama } from "@/lib/ollama";
import type { PoolQuestion } from "@/lib/questions";

export type AnswerEvaluation = {
  needsFollowUp: boolean;
  followUpQuestion: string;
  topicClosed: boolean;
};

const EVASIVE_RE =
  /^(норм|нормально|все норм|всё норм|не знаю|не помню|стандартно|обычно|как всегда|как обычно|нет|да|ничего|всё как обычно|все как обычно)[.!?\s]*$/i;

const MIN_SUBSTANTIVE_LEN = 40;

export async function evaluateAnswer(params: {
  role: string;
  department: string;
  questionText: string;
  answer: string;
  followUpDepth: number;
}): Promise<AnswerEvaluation> {
  const { role, department, questionText, answer, followUpDepth } = params;
  const trimmed = answer.trim();

  // Не больше одного уточнения на вопрос
  if (followUpDepth >= 1) {
    return { needsFollowUp: false, followUpQuestion: "", topicClosed: false };
  }

  if (!trimmed || trimmed === "[пропущено]") {
    return { needsFollowUp: false, followUpQuestion: "", topicClosed: false };
  }

  const isEvasive = EVASIVE_RE.test(trimmed);
  const isShort = trimmed.length < MIN_SUBSTANTIVE_LEN;

  // Содержательный ответ — не тратим LLM и не задаём уточнений
  if (!isEvasive && !isShort) {
    return { needsFollowUp: false, followUpQuestion: "", topicClosed: false };
  }

  // Короткий или уклончивый — просим у модели ОДИН конкретный уточняющий вопрос
  try {
    const raw = await askOllama(
      [
        {
          role: "system",
          content:
            'Ты — ведущий аудита. Ответ сотрудника получился коротким или уклончивым. Придумай ОДИН короткий уточняющий вопрос на русском, который поможет получить конкретику (пример, частоту, время, программу). Верни строго валидный JSON без markdown: {"followUpQuestion": "..."}',
        },
        {
          role: "user",
          content: `Должность: ${role || "не указана"}, отдел: ${department || "не указан"}\nВопрос: ${questionText}\nОтвет: ${answer}`,
        },
      ],
      { timeoutMs: 20000, maxTokens: 150 }
    );

    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]) as { followUpQuestion?: string };
      const q = String(parsed.followUpQuestion ?? "").trim();
      if (q) {
        return { needsFollowUp: true, followUpQuestion: q, topicClosed: false };
      }
    }
  } catch (err) {
    console.error("evaluateAnswer LLM error:", err);
  }

  // Фолбэк, если LLM не ответила
  if (isEvasive) {
    return {
      needsFollowUp: true,
      followUpQuestion:
        "Приведи, пожалуйста, конкретный пример из последней недели: что именно делал(а) и сколько времени заняло.",
      topicClosed: false,
    };
  }

  return { needsFollowUp: false, followUpQuestion: "", topicClosed: false };
}

export function skipClosedTopic(
  pool: PoolQuestion[],
  fromStep: number,
  _closedTopic: string
): number {
  // Отключено: оставляем для совместимости сигнатуры, но ничего не пропускаем
  return fromStep;
}
