import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get("session_id")?.value;

    if (!sessionId) {
      return NextResponse.json(
        { session: null },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: { company: true },
    });

    if (!session || session.status !== "in_progress") {
      // Если сессия завершена — убираем cookie, чтобы можно было начать новую
      cookieStore.delete("session_id");
      return NextResponse.json(
        { session: null },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        session: {
          id: session.id,
          department: session.department,
          role: session.role,
          currentStep: session.currentStep,
          companyName: session.company.name,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/session/current error:", error);
    return NextResponse.json(
      { session: null },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
}
