import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateSessionReport } from "@/lib/report";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const session = await prisma.session.findUnique({
      where: { id },
      include: { report: true },
    });

    if (!session) {
      return NextResponse.json({ error: "Сессия не найдена" }, { status: 404 });
    }

    // Если отчёт уже есть и это не ошибка — отдаём как есть
    if (session.report) {
      return NextResponse.json({ ok: true, payload: session.report.payload });
    }

    const report = await generateSessionReport(session.id);
    return NextResponse.json({ ok: true, payload: report.payload });
  } catch (error: any) {
    console.error("POST /api/session/[id]/report error:", error);
    return NextResponse.json(
      { error: error?.message ?? "Не удалось сформировать отчёт" },
      { status: 500 }
    );
  }
}
