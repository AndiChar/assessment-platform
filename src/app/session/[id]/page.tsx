import { prisma } from "@/lib/db";
import { getQuestionsForRole, type PoolQuestion } from "@/lib/questions";
import { notFound } from "next/navigation";
import Link from "next/link";
import QuestionForm from "./QuestionForm";
import SummaryConfirmation from "./SummaryConfirmation";
import ProgressMap from "@/components/ProgressMap";
import InsightCard from "@/components/InsightCard";
import EngagementBanner from "@/components/EngagementBanner";
import { estimateInsights } from "@/lib/insights";

export default async function SessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const session = await prisma.session.findUnique({
    where: { id },
    include: {
      company: true,
      blocks: { orderBy: { block: "desc" }, take: 1 },
      report: true,
      answers: {
        orderBy: { createdAt: "asc" },
        include: { question: true },
      },
    },
  });

  if (!session) notFound();

  const questions = getQuestionsForRole(session.role);
  const baseQuestion = questions[session.currentStep];
  const isFollowUp = Boolean(session.pendingQuestionText);
  const isFinalAi = isFollowUp && session.currentStep >= questions.length;

  const displayQuestion: PoolQuestion | undefined = isFollowUp
    ? {
        id: session.pendingQuestionId ?? `followup_${session.id}`,
        topic: baseQuestion?.topic ?? "role_specific",
        text: session.pendingQuestionText ?? "",
        type: "open",
      }
    : baseQuestion;

  const isCompleted = !displayQuestion;
  const lastSummary = session.blocks[0]?.summary ?? null;
  const reportPayload = session.report?.payload as any;
  const validAnswers = session.answers.filter(
    (a) => a.raw.trim() && a.raw.trim() !== "[пропущено]"
  );

  const insight = estimateInsights(
    session.answers.map((a) => ({
      raw: a.raw,
      questionText: a.question.text,
    }))
  );

  return (
    <main
      style={{
        maxWidth: 720,
        margin: "60px auto",
        padding: "0 20px",
        fontFamily: "sans-serif",
      }}
    >
      <p style={{ color: "#666", fontSize: 14, marginBottom: 0 }}>
        {session.company.name} · {session.department || "Отдел не указан"} ·{" "}
        {session.role || "Должность не указана"}
      </p>

      <ProgressMap
        currentTopic={displayQuestion?.topic}
        isCompleted={isCompleted}
        currentStep={session.currentStep}
        totalQuestions={questions.length}
      />

      {!isCompleted && (
        <EngagementBanner
          step={session.currentStep}
          total={questions.length}
          isCompleted={isCompleted}
          isFinalAi={isFinalAi}
        />
      )}

      {!isCompleted && validAnswers.length > 0 && (
        <InsightCard
          hoursPerWeek={insight.hoursPerWeek}
          message={insight.message}
          topAreas={insight.topAreas}
        />
      )}

      {!isCompleted && lastSummary && (
        <div
          style={{
            margin: "16px 0",
            padding: 14,
            borderRadius: 8,
            background: "#f4f8ff",
            border: "1px solid #d6e4ff",
          }}
        >
          <p style={{ margin: "0 0 6px", fontSize: 12, color: "#3b5bdb", fontWeight: 600 }}>
            Вот что я понял из предыдущего блока
          </p>
          <p style={{ margin: 0, fontSize: 15, color: "#222" }}>{lastSummary}</p>
        </div>
      )}

      {displayQuestion ? (
        <div>
          <p style={{ fontSize: 14, color: "#888", marginBottom: 4 }}>
            {isFinalAi
              ? "Финальный вопрос от ИИ"
              : `Блок ${Math.min(session.currentStep + 1, questions.length)} из ${questions.length}${
                  isFollowUp ? " · уточнение" : ""
                }`}
          </p>
          <QuestionForm
            key={displayQuestion.id}
            sessionId={session.id}
            question={displayQuestion}
            isFollowUp={isFollowUp}
            isAiFinal={isFinalAi}
          />
        </div>
      ) : (
        <div style={{ marginTop: 24 }}>
          <h1>Спасибо! Аудит завершён</h1>

          {reportPayload?.insufficient_data ? (
            <div
              style={{
                marginTop: 16,
                padding: 16,
                background: "#fff1f0",
                border: "1px solid #ffa39e",
                borderRadius: 8,
                color: "#a8071a",
              }}
            >
              <p style={{ margin: 0, fontWeight: 600 }}>Недостаточно данных для аудита</p>
              <p style={{ margin: "8px 0 0" }}>
                {reportPayload.message ??
                  "Вы пропустили почти все вопросы. Отнеситесь, пожалуйста, к опросу серьёзнее: без конкретных ответов мы не сможем понять ваши боли и подготовить план автоматизации."}
              </p>
            </div>
          ) : (
            <>
              <p style={{ color: "#555" }}>
                {reportPayload
                  ? "Итоговый отчёт для руководителя сформирован и сохранён."
                  : "Сессия завершена. Отчёт ещё обрабатывается или Ollama не ответила вовремя."}
              </p>

              {reportPayload && (
                <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 18 }}>
                  <section>
                    <h2 style={{ fontSize: 16 }}>Карта процессов</h2>
                    <p>{reportPayload.process_map}</p>
                  </section>

                  <section>
                    <h2 style={{ fontSize: 16 }}>Главные боли</h2>
                    <ul>
                      {(reportPayload.top_pains ?? []).map((p: string, i: number) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </section>

                  <section>
                    <h2 style={{ fontSize: 16 }}>Где ИИ может помочь</h2>
                    <ul>
                      {(reportPayload.ai_hypotheses ?? []).map((h: string, i: number) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </section>

                  <section>
                    <h2 style={{ fontSize: 16 }}>Черновик задачника</h2>
                    <ul>
                      {(reportPayload.task_draft ?? []).map((t: any, i: number) => (
                        <li key={i}>
                          <b>{t.title}</b> — роль: {t.role}, триггер: {t.trigger}
                        </li>
                      ))}
                    </ul>
                  </section>

                  <section>
                    <h2 style={{ fontSize: 16 }}>Ограничения</h2>
                    <ul>
                      {(reportPayload.limits ?? []).map((l: string, i: number) => (
                        <li key={i}>{l}</li>
                      ))}
                    </ul>
                  </section>

                  <SummaryConfirmation
                    sessionId={session.id}
                    feedback={reportPayload.feedback ?? null}
                  />
                </div>
              )}
            </>
          )}

          <div style={{ marginTop: 28, display: "flex", gap: 12 }}>
            <Link
              href="/start"
              style={{
                padding: "10px 16px",
                background: "#0070f3",
                color: "#fff",
                borderRadius: 6,
                textDecoration: "none",
              }}
            >
              Начать новый аудит
            </Link>
            <Link
              href="/"
              style={{
                padding: "10px 16px",
                border: "1px solid #ccc",
                borderRadius: 6,
                textDecoration: "none",
                color: "#333",
              }}
            >
              На главную
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
