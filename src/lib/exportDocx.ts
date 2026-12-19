import {
  Document,
  Packer,
  Paragraph,
  HeadingLevel,
  TextRun,
} from "docx";
import type { CompanyReport } from "@/lib/companyReport";

function p(text: string, opts?: { bold?: boolean; size?: number }) {
  return new Paragraph({
    children: [
      new TextRun({
        text: text || "—",
        bold: opts?.bold,
        size: opts?.size ?? 22,
      }),
    ],
    spacing: { after: 120 },
  });
}

function bulletList(items: string[]) {
  if (!items || items.length === 0) return [p("Нет данных")];
  return items.map(
    (item) =>
      new Paragraph({
        text: `• ${item}`,
        bullet: { level: 0 },
        spacing: { after: 80 },
      })
  );
}

function solutionParagraphs(solutions: any[]) {
  if (!solutions || solutions.length === 0) return [p("Нет данных")];
  return solutions.map(
    (s) =>
      new Paragraph({
        text: `• Боль: ${s.pain}\n  Как автоматизировать: ${s.how}\n  Инструменты: ${
          s.tools || "—"
        }\n  Эффект: ${s.expected_effect || s.effect || "—"}`,
        spacing: { after: 120 },
      })
  );
}

export async function buildSessionDocx(params: {
  sessionId: string;
  companyName: string;
  department: string;
  role: string;
  createdAt: Date;
  payload: any;
  blocks: { block: number; summary: string }[];
}): Promise<Buffer> {
  const { payload } = params;

  const children: Paragraph[] = [
    new Paragraph({
      text: "Отчёт по аудиту процессов",
      heading: HeadingLevel.HEADING_1,
    }),
    p(`Компания: ${params.companyName}`),
    p(`Отдел: ${params.department || "не указан"}`),
    p(`Должность: ${params.role || "не указана"}`),
    p(`Дата: ${params.createdAt.toLocaleString("ru-RU")}`),

    new Paragraph({
      text: "Карта процессов",
      heading: HeadingLevel.HEADING_2,
    }),
    p(payload?.process_map ?? "—"),

    new Paragraph({
      text: "Главные боли",
      heading: HeadingLevel.HEADING_2,
    }),
    ...bulletList(payload?.top_pains ?? []),

    new Paragraph({
      text: "Где ИИ может помочь",
      heading: HeadingLevel.HEADING_2,
    }),
    ...bulletList(payload?.ai_hypotheses ?? []),

    new Paragraph({
      text: "Предлагаемые решения ИИ (подробно)",
      heading: HeadingLevel.HEADING_2,
    }),
    ...solutionParagraphs(payload?.ai_solutions ?? []),

    new Paragraph({
      text: "Черновик задачника",
      heading: HeadingLevel.HEADING_2,
    }),
    ...(payload?.task_draft?.length
      ? payload.task_draft.map(
          (t: any) =>
            new Paragraph({
              text: `• ${t.title} — роль: ${t.role ?? "—"}, триггер: ${t.trigger ?? "—"}`,
              spacing: { after: 80 },
            })
        )
      : [p("Нет данных")]),

    new Paragraph({
      text: "Ограничения",
      heading: HeadingLevel.HEADING_2,
    }),
    ...bulletList(payload?.limits ?? []),
  ];

  if (params.blocks?.length) {
    children.push(
      new Paragraph({
        text: "Резюме блоков",
        heading: HeadingLevel.HEADING_2,
      })
    );
    for (const b of params.blocks) {
      children.push(p(`Блок ${b.block}: ${b.summary}`));
    }
  }

  if (payload?.feedback) {
    children.push(
      new Paragraph({
        text: "Обратная связь респондента",
        heading: HeadingLevel.HEADING_2,
      }),
      p(
        `Согласие со сводкой: ${payload.feedback.agrees ? "Да" : "Нет"}. Комментарий: ${
          payload.feedback.comment || "—"
        }`
      )
    );
  }

  const doc = new Document({ sections: [{ children }] });
  const buffer = await Packer.toBuffer(doc);
  return Buffer.from(buffer);
}

function groupSection(
  title: string,
  groups: CompanyReport["byDepartment"]
): Paragraph[] {
  const children: Paragraph[] = [
    new Paragraph({ text: title, heading: HeadingLevel.HEADING_2 }),
  ];
  if (!groups.length) {
    children.push(p("Нет данных"));
    return children;
  }
  for (const g of groups) {
    children.push(
      new Paragraph({
        text: `${g.key} (сессий: ${g.sessionsCount}, завершено: ${g.completedCount}, потенциал: ~${g.totalEstimatedHours} ч/нед)`,
        heading: HeadingLevel.HEADING_3,
      })
    );
    children.push(p("Боли:"));
    children.push(...bulletList(g.topPains));
    children.push(p("Где ИИ может помочь:"));
    children.push(...bulletList(g.aiHypotheses));
    children.push(p("Предлагаемые решения ИИ:"));
    children.push(...solutionParagraphs(g.aiSolutions ?? []));
    children.push(p("Черновик задачника:"));
    children.push(
      ...(g.taskDraft.length
        ? g.taskDraft.map((t) =>
            p(`• ${t.title} — роль: ${t.role}, триггер: ${t.trigger || "—"}`)
          )
        : [p("Нет данных")])
    );
    children.push(p("Ограничения:"));
    children.push(...bulletList(g.limits));
  }
  return children;
}

export async function buildCompanyDocx(report: CompanyReport): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({
      text: `Сводный отчёт по компании: ${report.company.name}`,
      heading: HeadingLevel.HEADING_1,
    }),
    p(`Код компании: ${report.company.code}`),
    p(`Отрасль: ${report.company.industry ?? "—"}`),
    p(`Всего сессий: ${report.sessionsCount} (завершено: ${report.completedCount})`),
    p(`Отделы: ${report.departments.join(", ") || "—"}`),
    p(`Роли: ${report.roles.join(", ") || "—"}`),
    p(`Общая оценка потенциала: ~${report.totalEstimatedHours} ч/нед`),

    new Paragraph({
      text: "Ключевые боли по компании",
      heading: HeadingLevel.HEADING_2,
    }),
    ...bulletList(report.topPains),

    new Paragraph({
      text: "Гипотезы: где ИИ закрывает боли",
      heading: HeadingLevel.HEADING_2,
    }),
    ...bulletList(report.aiHypotheses),

    new Paragraph({
      text: "Предлагаемые решения ИИ",
      heading: HeadingLevel.HEADING_2,
    }),
    ...solutionParagraphs(report.aiSolutions ?? []),

    new Paragraph({
      text: "Черновик задачника",
      heading: HeadingLevel.HEADING_2,
    }),
    ...(report.taskDraft.length
      ? report.taskDraft.map((t) =>
          p(`• ${t.title} — роль: ${t.role}, триггер: ${t.trigger || "—"}`)
        )
      : [p("Нет данных")]),

    new Paragraph({
      text: "Ограничения",
      heading: HeadingLevel.HEADING_2,
    }),
    ...bulletList(report.limits),
  ];

  children.push(...groupSection("Разбивка по отделам", report.byDepartment));
  children.push(...groupSection("Разбивка по ролям", report.byRole));

  children.push(
    new Paragraph({
      text: "Список анкет (сессий)",
      heading: HeadingLevel.HEADING_2,
    })
  );
  if (!report.sessions.length) {
    children.push(p("Нет сессий"));
  } else {
    for (const s of report.sessions) {
      children.push(
        p(
          `${new Date(s.createdAt).toLocaleString("ru-RU")} — ${s.department} / ${s.role} — статус: ${s.status}, отчёт: ${
            s.hasReport ? "готов" : "нет"
          }, ~${s.estimatedHours} ч/нед`
        )
      );
    }
  }

  const doc = new Document({ sections: [{ children }] });
  const buffer = await Packer.toBuffer(doc);
  return Buffer.from(buffer);
}
