import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function PrintSessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await prisma.session.findUnique({
    where: { id },
    include: {
      company: true,
      report: true,
      blocks: { orderBy: { block: "asc" } },
    },
  });

  if (!session) notFound();
  const payload = session.report?.payload as any;

  return (
    <main style={{ maxWidth: 800, margin: "30px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
      <div style={{ marginBottom: 20 }}>
        <PrintButton />
      </div>
      <h1>Отчёт по аудиту процессов</h1>
      <p><b>Компания:</b> {session.company.name}</p>
      <p><b>Отдел:</b> {session.department} · <b>Должность:</b> {session.role}</p>
      <p><b>Дата:</b> {session.createdAt.toLocaleString("ru-RU")}</p>

      {payload ? (
        <>
          <h2>Карта процессов</h2>
          <p>{payload.process_map}</p>
          <h2>Главные боли</h2>
          <ul>{(payload.top_pains ?? []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
          <h2>Где ИИ может помочь</h2>
          <ul>{(payload.ai_hypotheses ?? []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
          <h2>Черновик задачника</h2>
          <ul>{(payload.task_draft ?? []).map((t: any, i: number) => (
            <li key={i}><b>{t.title}</b> — роль: {t.role}, триггер: {t.trigger}</li>
          ))}</ul>
          <h2>Ограничения</h2>
          <ul>{(payload.limits ?? []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
        </>
      ) : (
        <p>Отчёт ещё не сформирован.</p>
      )}
    </main>
  );
}
