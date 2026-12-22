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

function normalizeForCompare(s: string): string {
  return s
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^a-zа-я0-9\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshteinSimple(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = new Array(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function similarityRatio(a: string, b: string): number {
  const na = normalizeForCompare(a);
  const nb = normalizeForCompare(b);
  if (!na || !nb) return 0;
  const maxLen = Math.max(na.length, nb.length);
  return 1 - levenshteinSimple(na, nb) / maxLen;
}

function isTooSimilar(q: string, previous: string[]): boolean {
  for (const p of previous) {
    if (similarityRatio(q, p) > 0.6) return true;
  }
  return false;
}

export async function generateFinalAiQuestion(params: {
  role: string;
  department: string;
  transcript: string;
  stage: number;
  previousQuestions?: string[];
}): Promise<string> {
  const { role, department, transcript, stage, previousQuestions = [] } = params;

  const avoid: string[] = [...previousQuestions];

  for (let attempt = 0; attempt < 2; attempt++) {
    const prevBlock = avoid.length
      ? `Уже заданные или отклонённые вопросы — не повторяй их ни дословно, ни по смыслу:\n${avoid
          .map((q, i) => `${i + 1}. ${q}`)
          .join("\n")}`
      : "Уточняющих вопросов ещё не было.";

    const retryNote =
      attempt > 0
        ? "\n\nВНИМАНИЕ: предыдущий твой вариант был слишком похож на уже заданный вопрос. Придумай СОВЕРШЕННО ДРУГОЙ вопрос про другой аспект работы сотрудника."
        : "";

    try {
      const raw = await askOllama(
        [
          {
            role: "system",
            content:
              'Ты — ИИ-аудитор компании. Проверь, всё ли ты правильно понял из ответов сотрудника, всё ли вяжется и чего не хватает для полной картины. Задай ОДИН короткий уточняющий вопрос на русском, который закроет пробел. НЕ повторяй уже заданные вопросы ни дословно, ни по смыслу. Если всё понятно — верни {"question": ""}. Верни строго валидный JSON без markdown: {"question": "..."}',
          },
          {
            role: "user",
            content: `Должность: ${role || "не указана"}, отдел: ${department || "не указан"}\nСтадия уточнения: ${stage} из 3\n\n${prevBlock}\n\nОтветы сотрудника:\n${transcript}\n\nСформулируй следующий уточняющий вопрос.${retryNote}`,
          },
        ],
        { timeoutMs: 40000, maxTokens: 400, think: false }
      );

      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]) as { question?: string };
        const q = String(parsed.question ?? "").trim();
        if (!q) return "";
        if (!isTooSimilar(q, avoid)) return q;
        avoid.push(q);
        continue;
      }
    } catch (err) {
      console.error("generateFinalAiQuestion error:", err);
    }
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
