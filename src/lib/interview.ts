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

  if (followUpDepth >= 1) {
    return { needsFollowUp: false, followUpQuestion: "", topicClosed: false };
  }
  if (!trimmed || trimmed === "[пропущено]") {
    return { needsFollowUp: false, followUpQuestion: "", topicClosed: false };
  }

  const isEvasive = EVASIVE_RE.test(trimmed);
  const isShort = trimmed.length < MIN_SUBSTANTIVE_LEN;

  if (!isEvasive && !isShort) {
    return { needsFollowUp: false, followUpQuestion: "", topicClosed: false };
  }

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
      { timeoutMs: 30000, maxTokens: 300, think: false }
    );

    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]) as { followUpQuestion?: string };
      const q = String(parsed.followUpQuestion ?? "").trim();
      if (q) return { needsFollowUp: true, followUpQuestion: q, topicClosed: false };
    }
  } catch (err) {
    console.error("evaluateAnswer LLM error:", err);
  }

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

export async function generateFinalAiQuestion(params: {
  role: string;
  department: string;
  transcript: string;
  stage: number;
  previousQuestions?: string[];
}): Promise<string> {
  const { role, department, transcript, stage, previousQuestions = [] } = params;

  const prevBlock = previousQuestions.length
    ? `Уже заданные уточняющие вопросы (не повторяй их):\n${previousQuestions
        .map((q, i) => `${i + 1}. ${q}`)
        .join("\n")}`
    : "Уточняющих вопросов ещё не было.";

  try {
    const raw = await askOllama(
      [
        {
          role: "system",
          content:
            'Ты — ИИ-аудитор компании. Твоя задача — проверить, всё ли ты правильно понял из ответов сотрудника, всё ли вяжется и чего не хватает для полной картины. Задай ОДИН короткий уточняющий вопрос на русском, который закроет пробел. Не повторяй уже заданные вопросы. Если всё понятно и вопросов больше нет — верни {"question": ""}. Верни строго валидный JSON без markdown: {"question": "..."}',
        },
        {
          role: "user",
          content: `Должность: ${role || "не указана"}, отдел: ${department || "не указан"}\nСтадия уточнения: ${stage} из 3\n${prevBlock}\n\nОтветы сотрудника:\n${transcript}\n\nСформулируй следующий уточняющий вопрос или верни пустую строку, если всё понятно.`,
        },
      ],
      { timeoutMs: 40000, maxTokens: 400, think: false }
    );

    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]) as { question?: string };
      const q = String(parsed.question ?? "").trim();
      return q;
    }
  } catch (err) {
    console.error("generateFinalAiQuestion error:", err);
  }

  return "";
}

export function skipClosedTopic(
  _pool: PoolQuestion[],
  fromStep: number,
  _closedTopic: string
): number {
  return fromStep;
}
