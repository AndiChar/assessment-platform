import { askOllama } from "@/lib/ollama";
import type { PoolQuestion } from "@/lib/questions";

export type AnswerEvaluation = {
  needsFollowUp: boolean;
  followUpQuestion: string;
  topicClosed: boolean;
};

const EVASIVE_RE =
  /^(норм|нормально|все норм|всё норм|не знаю|стандартно|обычно|как всегда|нет|да|ничего|всё как обычно)[.!?\s]*$/i;

export async function evaluateAnswer(params: {
  role: string;
  department: string;
  questionText: string;
  answer: string;
  followUpDepth: number;
}): Promise<AnswerEvaluation> {
  const { role, department, questionText, answer, followUpDepth } = params;
  const trimmed = answer.trim();

  // Пропущенные или слишком короткие/пустые ответы не гоняем через LLM
  if (!trimmed || trimmed === "[пропущено]") {
    return { needsFollowUp: false, followUpQuestion: "", topicClosed: false };
  }

  // Если уже был 1 уточняющий вопрос, а ответ всё ещё уклончивый — задаём шаблонное уточнение
  if (followUpDepth >= 1 && (trimmed.length < 15 || EVASIVE_RE.test(trimmed))) {
    if (followUpDepth < 2) {
      return {
        needsFollowUp: true,
        followUpQuestion:
          "Пожалуйста, приведи конкретный пример из последней недели: что именно ты делал(а) и сколько времени это заняло?",
        topicClosed: false,
      };
    }
    return { needsFollowUp: false, followUpQuestion: "", topicClosed: false };
  }

  // Быстрая эвристика: если ответ короткий и это первый уровень — сразу просим уточнить
  if (trimmed.length < 20 || EVASIVE_RE.test(trimmed)) {
    if (followUpDepth < 2) {
      return {
        needsFollowUp: true,
        followUpQuestion:
          "Ответ получился коротким. Уточни, пожалуйста: какие именно задачи или процессы имеются в виду, как часто это происходит и сколько времени занимает?",
        topicClosed: false,
      };
    }
    return { needsFollowUp: false, followUpQuestion: "", topicClosed: false };
  }

  try {
    const raw = await askOllama(
      [
        {
          role: "system",
          content:
            'Ты — ведущий аудита компании. Оцени ответ сотрудника и верни СТРОГО валидный JSON на русском без markdown и пояснений: {"needsFollowUp": boolean, "followUpQuestion": string, "topicClosed": boolean}. Правила: needsFollowUp=true только если ответ размытый, поверхностный или не содержит конкретики (примеров, времени, программ). followUpQuestion — один короткий конкретный уточняющий вопрос на русском (если needsFollowUp=false — пустая строка). topicClosed=true только если ответ полностью и подробно закрывает тему и уточнения точно не нужны.',
        },
        {
          role: "user",
          content: `Должность: ${role}, отдел: ${department}\nВопрос: ${questionText}\nОтвет сотрудника: ${answer}\nУровень уточнения: ${followUpDepth}`,
        },
      ],
      { timeoutMs: 25000, maxTokens: 250 }
    );

    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("No JSON from evaluator");

    const parsed = JSON.parse(match[0]) as Partial<AnswerEvaluation>;
    const needs = Boolean(parsed.needsFollowUp) && followUpDepth < 2;
    const followUp = needs
      ? String(parsed.followUpQuestion ?? "").trim() ||
        "Уточни, пожалуйста, подробнее с конкретным примером."
      : "";

    return {
      needsFollowUp: needs,
      followUpQuestion: followUp,
      topicClosed: Boolean(parsed.topicClosed),
    };
  } catch (err) {
    console.error("evaluateAnswer LLM error:", err);
    // Фолбэк, если модель не ответила
    return {
      needsFollowUp: false,
      followUpQuestion: "",
      topicClosed: false,
    };
  }
}

export function skipClosedTopic(
  pool: PoolQuestion[],
  fromStep: number,
  closedTopic: string
): number {
  let next = fromStep;
  while (next < pool.length && pool[next].topic === closedTopic) {
    next += 1;
  }
  return next;
}
