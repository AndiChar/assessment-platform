import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getQuestionsForRole } from "@/lib/questions";
import { askOllama } from "@/lib/ollama";
import { generateSessionReport } from "@/lib/report";
import { evaluateAnswer, skipClosedTopic } from "@/lib/interview";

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
    const baseQuestion = pool[session.currentStep];
    const wasFollowUp = Boolean(session.pendingQuestionText);

    // Найдём или создадим запись Question
    let question = await prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!question) {
      const foundBase = pool.find((q) => q.id === questionId);
      const parentId = wasFollowUp
        ? baseQuestion?.id ?? null
        : foundBase?.id ?? null;

      question = await prisma.question.create({
        data: {
          id: questionId,
          topic: baseQuestion?.topic ?? foundBase?.topic ?? "real_day",
          text: wasFollowUp
            ? session.pendingQuestionText ?? "Уточняющий вопрос"
            : foundBase?.text ?? "Вопрос из пула",
          type: "open",
          role: session.role,
          isFollowUp: wasFollowUp,
          parentQuestionId: wasFollowUp ? parentId : null,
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

    let nextStep = session.currentStep;
    let nextPendingText: string | null = null;
    let nextPendingId: string | null = null;
    let nextFollowUpDepth = 0;

    const isSkipped = raw === "[пропущено]";

    if (isSkipped) {
      // Пропуск — без уточнений, сразу идём к следующему базовому вопросу
      nextStep = session.currentStep + 1;
    } else if (!wasFollowUp) {
      // Ответ на базовый вопрос
      const evaluation = await evaluateAnswer({
        role: session.role,
        department: session.department,
        questionText: baseQuestion?.text ?? question.text,
        answer: raw,
        followUpDepth: 0,
      });

      if (evaluation.needsFollowUp && evaluation.followUpQuestion) {
        nextPendingText = evaluation.followUpQuestion;
        nextPendingId = `followup_${question.id}_1`;
        nextFollowUpDepth = 1;
        nextStep = session.currentStep;
      } else if (evaluation.topicClosed && baseQuestion?.topic) {
        nextStep = skipClosedTopic(pool, session.currentStep + 1, baseQuestion.topic);
      } else {
        nextStep = session.currentStep + 1;
      }
    } else {
      // Ответ на уточняющий вопрос
      const depth = session.followUpDepth;
      if (depth < 2) {
        const evaluation = await evaluateAnswer({
          role: session.role,
          department: session.department,
          questionText: session.pendingQuestionText ?? "",
          answer: raw,
          followUpDepth: depth,
        });

        if (evaluation.needsFollowUp && evaluation.followUpQuestion) {
          nextPendingText = evaluation.followUpQuestion;
          nextPendingId = `followup_${baseQuestion?.id ?? question.id}_${depth + 1}`;
          nextFollowUpDepth = depth + 1;
          nextStep = session.currentStep;
        } else {
          nextStep = evaluation.topicClosed && baseQuestion?.topic
            ? skipClosedTopic(pool, session.currentStep + 1, baseQuestion.topic)
            : session.currentStep + 1;
        }
      } else {
        nextStep = session.currentStep + 1;
      }
    }

    if (nextStep > pool.length) nextStep = pool.length;

    const isLast = nextStep >= pool.length && !nextPendingText;

    await prisma.session.update({
      where: { id: session.id },
      data: {
        currentStep: nextStep,
        pendingQuestionText: nextPendingText,
        pendingQuestionId: nextPendingId,
        followUpDepth: nextFollowUpDepth,
        status: isLast ? "completed" : "in_progress",
      },
    });

    // Резюме каждые 5 базовых вопросов
    let blockSummaryText: string | null = null;
    const shouldSummarize =
      !nextPendingText && nextStep > 0 && nextStep % 5 === 0 && !isLast;

    if (shouldSummarize) {
      try {
        const allAnswers = await prisma.answer.findMany({
          where: { sessionId: session.id },
          orderBy: { createdAt: "asc" },
          include: { question: true },
        });

        const validAnswers = allAnswers.filter(
          (a) => a.raw.trim() !== "[пропущено]"
        );

        const context = validAnswers
          .slice(-7)
          .map((a, i) => `Вопрос: ${a.question.text}\nОтвет: ${a.raw}`)
          .join("\n\n");

        blockSummaryText = await askOllama([
          {
            role: "system",
            content:
              "Ты — ведущий аудита компании. Отвечай кратко, 2–3 предложениями, связным текстом без маркеров списка и без вступительных фраз. ВАЖНО: ответ должен быть ТОЛЬКО на русском языке. Подытожь главную боль или наблюдение из ответов сотрудника.",
          },
          {
            role: "user",
            content: `Должность: ${session.role}, отдел: ${session.department}.\n\nПоследние ответы:\n${context}\n\nНапиши короткое резюме на русском языке.`,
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

    if (isLast) {
      try {
        await generateSessionReport(session.id);
      } catch (reportError) {
        console.error("Report generation error:", reportError);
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
