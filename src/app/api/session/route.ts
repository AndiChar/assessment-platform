import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const code = String(body.code ?? "").trim().toUpperCase();
    const department = String(body.department ?? "").trim();
    const role = String(body.role ?? "").trim();

    if (!code || !department || !role) {
      return NextResponse.json(
        { error: "Заполни код компании, отдел и должность" },
        { status: 400 }
      );
    }

    const company = await prisma.company.findUnique({
      where: { code },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Компания с таким кодом не найдена" },
        { status: 404 }
      );
    }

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
      maxAge: 60 * 60 * 24 * 7, // 7 дней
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
