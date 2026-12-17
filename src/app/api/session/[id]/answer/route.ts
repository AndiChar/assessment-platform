import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getQuestionsForRole } from "@/lib/questions";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const questionId = String(body.questionId ?? "");
    const raw = String(body.raw ?? "").trim();

    if (!questionId || !raw) {
      return NextResponse.json(
        { error: "Нужен ответ на вопрос" },
        { status: 400 }
      );
    }

    const session = await prisma.session.findUnique({ where: { id } });
    if (!session) {
      return NextResponse.json({ error: "Сессия не найдена" }, { status: 404 });
    }

    // Ищем вопрос в пуле, чтобы сохранить его текст/тип в таблицу Question
    const pool = getQuestionsForRole(session.role);
    const found = pool.find((q) => q.id === questionId);

    let question = await prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!question) {
      question = await prisma.question.create({
        data: {
          id: questionId,
          topic: found?.topic ?? "real_day",
          text: found?.text ?? "Вопрос из пула",
          type: found?.type ?? "open",
          role: session.role,
        },
      });
    }

    await prisma.answer.create({
      data: {
        sessionId: session.id,
        questionId: question.id,
        raw,
      },
    });

    const nextStep = session.currentStep + 1;
    const isLast = nextStep >= pool.length;

    await prisma.session.update({
      where: { id: session.id },
      data: {
        currentStep: nextStep,
        status: isLast ? "completed" : "in_progress",
      },
    });

    return NextResponse.json({ ok: true, currentStep: nextStep });
  } catch (error) {
    console.error("POST /api/session/[id]/answer error:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
