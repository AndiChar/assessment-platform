import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { askOllama } from "@/lib/ollama";
import { hintCache } from "@/lib/hintCache";

function hash(str: string) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  }
  return String(h >>> 0);
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const questionId = String(body.questionId ?? "");
    const questionText = String(body.questionText ?? "");
    const isFollowUp = Boolean(body.isFollowUp);
    const isAiFinal = Boolean(body.isAiFinal);

    if (!questionId || !questionText) {
      return NextResponse.json({ error: "Нет вопроса" }, { status: 400 });
    }

    const session = await prisma.session.findUnique({
      where: { id },
      include: {
        answers: {
          orderBy: { createdAt: "asc" },
          include: { question: true },
        },
      },
    });
    if (!session) {
      return NextResponse.json({ error: "Сессия не найдена" }, { status: 404 });
    }

    const role = session.role || "сотрудник";
    const department = session.department || "не указан";

    const validAnswers = session.answers.filter(
      (a) => a.raw.trim() && a.raw.trim() !== "[пропущено]"
    );

    const transcript = validAnswers
      .slice(-12)
      .map((a, i) => `В${i + 1}: ${a.question.text}\nОтвет: ${a.raw.slice(0, 400)}`)
      .join("\n\n")
      .slice(0, 5000);

    const cacheKey = `${questionId}|${role}|${department}|${hash(transcript)}|${
      isFollowUp ? 1 : 0
    }`;

    const cached = hintCache.get(cacheKey);
    if (cached) {
      return NextResponse.json({ hint: cached });
    }

    const contextBlock = transcript
      ? `Вот что ты уже рассказывал(а) ранее в этом интервью:\n${transcript}\n\n`
      : "";

    const taskLine = isAiFinal
      ? "Это уточняющий вопрос ИИ-аудитора по твоим предыдущим ответам. Ответь конкретнее: закрой пробел, который остался, опираясь на то, что уже рассказывал(а)."
      : isFollowUp
      ? "Это уточняющий вопрос по твоему предыдущему ответу. Дай более конкретный ответ: пример, частоту, время, программу."
      : "Напиши примерный ответ на текущий вопрос.";

    const prompt = `Ты — сотрудник с должностью «${role}» в отделе «${department}».
${contextBlock}Текущий вопрос: «${questionText}»

${taskLine}
Требования:
- от первого лица, 2–4 предложения;
- логично продолжай свои предыдущие ответы: используй те же программы, задачи и детали, не противоречь себе;
- если в предыдущих ответах уже упоминались конкретные программы/процессы — опирайся на них;
- добавь конкретику: как часто, сколько времени, что раздражает или мешает;
- не пиши «пример», «ответ», не упоминай, что ты ИИ;
- верни только текст ответа, без рассуждений.`;

    let hint = await askOllama(
      [
        {
          role: "system",
          content:
            "Ты помогаешь сотруднику собрать мысли. Отвечай кратко, по-русски, без воды, как реальный сотрудник. Не пиши рассуждения, сразу давай готовый текст ответа. Опирайся на предыдущие ответы сотрудника.",
        },
        { role: "user", content: prompt },
      ],
      { timeoutMs: 60000, maxTokens: 600, think: false }
    );

    if (!hint) {
      hint = await askOllama(
        [
          {
            role: "system",
            content:
              "Верни только готовый текст ответа от первого лица, 2–3 предложения, без рассуждений и без пояснений. Продолжай историю сотрудника.",
          },
          { role: "user", content: prompt },
        ],
        { timeoutMs: 60000, maxTokens: 400, think: false }
      );
    }

    if (hint) {
      hintCache.set(cacheKey, hint);
    }

    return NextResponse.json({ hint });
  } catch (error) {
    console.error("hint error:", error);
    return NextResponse.json({ hint: "" });
  }
}
