import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { buildSessionDocx, buildCompanyDocx } from "@/lib/exportDocx";
import { buildCompanyReport } from "@/lib/companyReport";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const sessionId = url.searchParams.get("sessionId");
    const companyCode = url.searchParams.get("companyCode");

    if (sessionId) {
      const session = await prisma.session.findUnique({
        where: { id: sessionId },
        include: {
          company: true,
          report: true,
          blocks: { orderBy: { block: "asc" } },
        },
      });

      if (!session || !session.report) {
        return NextResponse.json(
          { error: "Сессия или отчёт не найдены" },
          { status: 404 }
        );
      }

      const buffer = await buildSessionDocx({
        sessionId: session.id,
        companyName: session.company.name,
        department: session.department,
        role: session.role,
        createdAt: session.createdAt,
        payload: session.report.payload as any,
        blocks: session.blocks.map((b) => ({ block: b.block, summary: b.summary })),
      });

      return new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="session-report-${session.id}.docx"`,
        },
      });
    }

    if (companyCode) {
      const report = await buildCompanyReport(companyCode);
      if (!report) {
        return NextResponse.json(
          { error: "Компания не найдена" },
          { status: 404 }
        );
      }

      const buffer = await buildCompanyDocx(report);
      return new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="company-report-${report.company.code}.docx"`,
        },
      });
    }

    return NextResponse.json(
      { error: "Укажи sessionId или companyCode" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json(
      { error: "Ошибка экспорта" },
      { status: 500 }
    );
  }
}
