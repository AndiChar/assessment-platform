import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { askOllama } from "@/lib/ollama";
import { hintCache } from "@/lib/hintCache";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const questionId = String(body.questionId ?? "");
    const questionText = String(body.questionText ?? "");

    if (!questionId || !questionText) {
      return NextResponse.json({ error: "Нет вопроса" }, { status: 400 });
    }

    const session = await prisma.session.findUnique({ where: { id } });
    if (!session) {
      return NextResponse.json({ error: "Сессия не найдена" }, { status: 404 });
    }

    const role = session.role || "сотрудник";
    const department = session.department || "не указан";
    const key = `${questionId}|${role}|${department}`;

    const cached = hintCache.get(key);
    if (cached) {
      return NextResponse.json({ hint: cached });
    }

    const prompt = `Ты — сотрудник с должностью «${role}» в отделе «${department}».
Напиши примерный ответ на вопрос: «${questionText}».
Требования: от первого лица, 2–4 предложения, конкретные детали (какие программы, как часто, сколько времени, какие боли или раздражение). Не используй слова «пример», «ответ», не упоминай, что ты ИИ. Верни только текст ответа, без рассуждений.`;

    let hint = await askOllama(
      [
        {
          role: "system",
          content:
            "Ты помогаешь сотруднику собрать мысли. Отвечай кратко, по-русски, без воды, как реальный сотрудник. Не пиши рассуждения, сразу давай готовый текст ответа.",
        },
        { role: "user", content: prompt },
      ],
      { timeoutMs: 60000, maxTokens: 600, think: false }
    );

    if (!hint) {
      // Повторная попытка с более жёстким ограничением
      hint = await askOllama(
        [
          {
            role: "system",
            content:
              "Верни только готовый текст ответа от первого лица, 2–3 предложения, без рассуждений и без пояснений.",
          },
          { role: "user", content: prompt },
        ],
        { timeoutMs: 60000, maxTokens: 400, think: false }
      );
    }

    if (hint) {
      hintCache.set(key, hint);
    }

    return NextResponse.json({ hint });
  } catch (error) {
    console.error("hint error:", error);
    return NextResponse.json({ hint: "" });
  }
}
