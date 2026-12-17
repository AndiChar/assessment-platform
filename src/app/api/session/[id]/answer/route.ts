import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getQuestionsForRole } from "@/lib/questions";
import { askOllama } from "@/lib/ollama";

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

    // Резюме блока каждые 5 ответов или в самом конце
    let blockSummaryText: string | null = null;
    const shouldSummarize = nextStep % 5 === 0 || isLast;

    if (shouldSummarize) {
      try {
        const recentAnswers = await prisma.answer.findMany({
          where: { sessionId: session.id },
          orderBy: { createdAt: "asc" },
          include: { question: true },
        });

        const context = recentAnswers
          .slice(-5)
          .map((a, i) => `Вопрос ${i + 1}: ${a.question.text}\nОтвет: ${a.raw}`)
          .join("\n\n");

        blockSummaryText = await askOllama([
          {
            role: "system",
            content:
              "Ты — ведущий аудита компании. Отвечай кратко, по-русски, 2–3 предложениями, связным текстом без маркеров списка. Подытожь, что понял из последних ответов сотрудника, и выдели главную боль или наблюдение.",
          },
          {
            role: "user",
            content: `Должность: ${session.role}, отдел: ${session.department}.\n\nПоследние ответы:\n${context}\n\nНапиши короткое резюме «вот что я понял».`,
          },
        ]);

        if (blockSummaryText) {
          const blockNumber = Math.ceil(nextStep / 5);
          await prisma.blockSummary.create({
            data: {
              sessionId: session.id,
              block: blockNumber,
              summary: blockSummaryText,
            },
          });
        }
      } catch (aiError) {
        console.error("Ollama summary error:", aiError);
      }
    }

    return NextResponse.json({
      ok: true,
      currentStep: nextStep,
      blockSummary: blockSummaryText,
    });
  } catch (error) {
    console.error("POST /api/session/[id]/answer error:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
