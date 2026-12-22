import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

function csvEscape(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (s.includes(",") || s.includes("\n") || s.includes('"')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSession(["admin", "coach"]);
  } catch {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const survey = await prisma.survey.findUnique({
    where: { id },
    include: {
      questions: { orderBy: { order: "asc" } },
      responses: {
        orderBy: { submittedAt: "asc" },
        include: { answers: true },
      },
    },
  });
  if (!survey) return new Response("not found", { status: 404 });

  const header = [
    "Fecha",
    "Nombre",
    "Teléfono",
    ...survey.questions.map((q) => q.question),
  ];
  const rows = survey.responses.map((r) => {
    const byQ = new Map(r.answers.map((a) => [a.questionId, a]));
    return [
      new Date(r.submittedAt).toISOString(),
      r.clientName ?? "",
      r.clientPhone ?? "",
      ...survey.questions.map((q) => {
        const a = byQ.get(q.id);
        if (!a) return "";
        if (a.valueText !== null) return a.valueText;
        if (a.valueNum !== null) return String(a.valueNum);
        if (a.valueJson) {
          try {
            return (JSON.parse(a.valueJson) as string[]).join(" | ");
          } catch {
            return a.valueJson;
          }
        }
        return "";
      }),
    ];
  });

  const csv = [header, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
  // BOM para que Excel abra UTF-8 correctamente
  const body = "\uFEFF" + csv;

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${survey.slug}.csv"`,
    },
  });
}
