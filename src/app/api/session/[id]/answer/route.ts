import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getQuestionsForRole } from "@/lib/questions";
import { askOllama } from "@/lib/ollama";
import { generateSessionReport } from "@/lib/report";
import { evaluateAnswer, generateFinalAiQuestion } from "@/lib/interview";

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
      return NextResponse.json({ error: "Нужен ответ на вопрос" }, { status: 400 });
    }

    const session = await prisma.session.findUnique({ where: { id } });
    if (!session) {
      return NextResponse.json({ error: "Сессия не найдена" }, { status: 404 });
    }

    const pool = getQuestionsForRole(session.role);
    const baseQuestion = pool[session.currentStep];
    const wasFollowUp = Boolean(session.pendingQuestionText);
    const isFinalAi = wasFollowUp && session.currentStep >= pool.length;

    let question = await prisma.question.findUnique({ where: { id: questionId } });

    if (!question) {
      const foundBase = pool.find((q) => q.id === questionId);
      const parentId = wasFollowUp ? baseQuestion?.id ?? null : foundBase?.id ?? null;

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
      data: { sessionId: session.id, questionId: question.id, raw },
    });

    const allAnswersNow = await prisma.answer.findMany({
      where: { sessionId: session.id },
      orderBy: { createdAt: "asc" },
      include: { question: true },
    });
    const validAnswersNow = allAnswersNow.filter(
      (a) => a.raw.trim() && a.raw.trim() !== "[пропущено]"
    );

    let nextStep = session.currentStep;
    let nextPendingText: string | null = null;
    let nextPendingId: string | null = null;
    let nextFollowUpDepth = 0;
    let nextAiFinalStage = session.aiFinalStage ?? 0;
    let finishSession = false;

    const isSkipped = raw === "[пропущено]";

    if (isFinalAi) {
      if (session.aiFinalStage < 2) {
        const transcript = validAnswersNow
          .map((a, i) => `Вопрос ${i + 1}: ${a.question.text}\nОтвет: ${a.raw}`)
          .join("\n\n");

        const q = await generateFinalAiQuestion({
          role: session.role,
          department: session.department,
          transcript,
          stage: session.aiFinalStage + 1,
        });

        nextPendingText = q;
        nextPendingId = `ai_final_${session.aiFinalStage + 1}`;
        nextAiFinalStage = session.aiFinalStage + 1;
        nextStep = pool.length;
      } else {
        nextPendingText = null;
        nextPendingId = null;
        nextStep = pool.length;
        nextAiFinalStage = 3;
        finishSession = true;
      }
    } else if (isSkipped) {
      nextStep = session.currentStep + 1;
    } else if (!wasFollowUp) {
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
      } else {
        nextStep = session.currentStep + 1;
      }
    } else {
      nextStep = session.currentStep + 1;
    }

    if (nextStep > pool.length) nextStep = pool.length;

    // После базовых 25 вопросов — 1–2 финальных вопроса от ИИ про боли
    if (
      !finishSession &&
      !isFinalAi &&
      nextStep >= pool.length &&
      !nextPendingText &&
      nextAiFinalStage === 0
    ) {
      if (validAnswersNow.length === 0) {
        nextStep = pool.length;
        nextAiFinalStage = 3;
        finishSession = true;
      } else {
        const transcript = validAnswersNow
          .map((a, i) => `Вопрос ${i + 1}: ${a.question.text}\nОтвет: ${a.raw}`)
          .join("\n\n");

        const q = await generateFinalAiQuestion({
          role: session.role,
          department: session.department,
          transcript,
          stage: 1,
        });

        nextPendingText = q;
        nextPendingId = "ai_final_1";
        nextAiFinalStage = 1;
        nextStep = pool.length;
      }
    }

    await prisma.session.update({
      where: { id: session.id },
      data: {
        currentStep: nextStep,
        pendingQuestionText: nextPendingText,
        pendingQuestionId: nextPendingId,
        followUpDepth: nextFollowUpDepth,
        aiFinalStage: nextAiFinalStage,
        status: finishSession ? "completed" : "in_progress",
      },
    });

    // Резюме блока каждые 5 базовых вопросов (не для финальных вопросов ИИ)
    let blockSummaryText: string | null = null;
    const shouldSummarize =
      !isFinalAi &&
      !nextPendingText &&
      !finishSession &&
      nextStep > 0 &&
      nextStep % 5 === 0 &&
      nextStep < pool.length;

    if (shouldSummarize) {
      try {
        const recentValid = validAnswersNow.slice(-7);
        if (recentValid.length === 0) {
          blockSummaryText = "В этом блоке нет содержательных ответов — резюме не сформировано.";
        } else {
          const context = recentValid
            .map((a) => `Вопрос: ${a.question.text}\nОтвет: ${a.raw}`)
            .join("\n\n");

          blockSummaryText = await askOllama([
            {
              role: "system",
              content:
                "Ты — ведущий аудита компании. Отвечай кратко, 2–3 предложениями, связным текстом без маркеров списка и без вступительных фраз. ВАЖНО: ответ должен быть ТОЛЬКО на русском языке. Подытожь главную боль или наблюдение из ответов сотрудника.",
            },
            {
              role: "user",
              content: `Должность: ${session.role || "не указана"}, отдел: ${session.department || "не указан"}.\n\nПоследние ответы:\n${context}\n\nНапиши короткое резюме на русском языке.`,
            },
          ]);
        }

        if (blockSummaryText) {
          const blockNumber = Math.ceil(nextStep / 5);
          await prisma.blockSummary.create({
            data: { sessionId: session.id, block: blockNumber, summary: blockSummaryText },
          });
        }
      } catch (aiError) {
        console.error("Ollama summary error:", aiError);
      }
    }

    if (finishSession) {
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
    return NextResponse.json({ error: "Внутренняя ошибка сервера" }, { status: 500 });
  }
}
