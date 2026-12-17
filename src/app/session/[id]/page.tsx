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
    include: { company: true },
  });

  if (!session) notFound();

  const questions = getQuestionsForRole(session.role);
  const currentQuestion = questions[session.currentStep];
  const isCompleted = !currentQuestion;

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
