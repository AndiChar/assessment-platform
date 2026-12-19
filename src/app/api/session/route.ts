import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { resolveOrCreateCompany } from "@/lib/companyLookup";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const companyInput = String(body.code ?? "").trim();
    const department = String(body.department ?? "").trim();
    const role = String(body.role ?? "").trim();

    if (!companyInput) {
      return NextResponse.json(
        { error: "Укажи компанию (код или название) — это обязательное поле" },
        { status: 400 }
      );
    }

    const company = await resolveOrCreateCompany(companyInput);

    const session = await prisma.session.create({
      data: {
        companyId: company.id,
        department,
        role,
        status: "in_progress",
        currentStep: 0,
      },
    });

    const cookieStore = await cookies();
    cookieStore.set("session_id", session.id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return NextResponse.json({ sessionId: session.id });
  } catch (error) {
    console.error("POST /api/session error:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
