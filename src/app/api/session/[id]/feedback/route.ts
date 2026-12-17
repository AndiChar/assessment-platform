import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const agrees = Boolean(body.agrees);
    const comment = String(body.comment ?? "").trim();

    const session = await prisma.session.findUnique({
      where: { id },
      include: { report: true },
    });
    if (!session) {
      return NextResponse.json({ error: "Сессия не найдена" }, { status: 404 });
    }

    const feedback = {
      agrees,
      comment,
      createdAt: new Date().toISOString(),
    };

    if (session.report) {
      const currentPayload = (session.report.payload as any) ?? {};
      const updatedPayload = { ...currentPayload, feedback };
      await prisma.report.update({
        where: { id: session.report.id },
        data: { payload: updatedPayload },
      });
    } else {
      await prisma.report.create({
        data: {
          sessionId: session.id,
          payload: { feedback },
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST feedback error:", error);
    return NextResponse.json({ error: "Ошибка сервера" }, { status: 500 });
  }
}
