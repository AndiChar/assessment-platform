import { prisma } from "@/lib/db";
import { getQuestionsForRole } from "@/lib/questions";
import { notFound } from "next/navigation";
import QuestionForm from "./QuestionForm";
import ProgressMap from "@/components/ProgressMap";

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
    },
  });

  if (!session) notFound();

  const questions = getQuestionsForRole(session.role);
  const currentQuestion = questions[session.currentStep];
  const isCompleted = !currentQuestion;
  const lastSummary = session.blocks[0]?.summary ?? null;

  return (
    <main
      style={{
        maxWidth: 640,
        margin: "60px auto",
        padding: "0 20px",
        fontFamily: "sans-serif",
      }}
    >
      <p style={{ color: "#666", fontSize: 14, marginBottom: 0 }}>
        {session.company.name} · {session.department} · {session.role}
      </p>

      <ProgressMap
        currentTopic={currentQuestion?.topic}
        isCompleted={isCompleted}
      />

      {lastSummary && (
        <div
          style={{
            margin: "16px 0",
            padding: 14,
            borderRadius: 8,
            background: "#f4f8ff",
            border: "1px solid #d6e4ff",
          }}
        >
          <p
            style={{
              margin: "0 0 6px",
              fontSize: 12,
              color: "#3b5bdb",
              fontWeight: 600,
            }}
          >
            Вот что я понял из предыдущего блока
          </p>
          <p style={{ margin: 0, fontSize: 15, color: "#222" }}>
            {lastSummary}
          </p>
        </div>
      )}

      {currentQuestion ? (
        <div>
          <p style={{ fontSize: 14, color: "#888", marginBottom: 4 }}>
            Вопрос {session.currentStep + 1} из {questions.length}
          </p>
          <QuestionForm
            key={currentQuestion.id}
            sessionId={session.id}
            question={currentQuestion}
          />
        </div>
      ) : (
        <div>
          <h1>Спасибо! Вопросы пула пройдены</h1>
          <p style={{ color: "#555" }}>
            Здесь на следующем шаге появится сводка и переход к отчёту.
          </p>
        </div>
      )}
    </main>
  );
}
