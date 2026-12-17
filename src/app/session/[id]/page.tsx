import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";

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

  if (!session) {
    notFound();
  }

  return (
    <main style={{ maxWidth: 640, margin: "60px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
      <h1>Интервью началось</h1>
      <p>
        Компания: <b>{session.company.name}</b>
      </p>
      <p>
        Отдел: <b>{session.department}</b> · Должность: <b>{session.role}</b>
      </p>
      <p style={{ color: "#555", marginTop: 24 }}>
        Движок интервью подключим следующим шагом.
      </p>
    </main>
  );
}
