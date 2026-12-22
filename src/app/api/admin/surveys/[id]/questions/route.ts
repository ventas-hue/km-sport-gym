import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Replace all questions of a survey atomically. Simpler than per-question CRUD
// for the admin editor, which sends the full list on save.
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSession(["admin", "coach"]);
  } catch {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body?.questions || !Array.isArray(body.questions)) {
    return NextResponse.json({ error: "questions_required" }, { status: 400 });
  }

  await prisma.$transaction([
    prisma.surveyQuestion.deleteMany({ where: { surveyId: id } }),
    prisma.surveyQuestion.createMany({
      data: body.questions.map((q: Record<string, unknown>, i: number) => ({
        surveyId: id,
        order: i,
        type: String(q.type ?? "short_text"),
        question: String(q.question ?? ""),
        helpText: q.helpText ? String(q.helpText) : null,
        required: !!q.required,
        options: Array.isArray(q.options) ? JSON.stringify(q.options) : null,
        minValue: typeof q.minValue === "number" ? q.minValue : null,
        maxValue: typeof q.maxValue === "number" ? q.maxValue : null,
        minLabel: q.minLabel ? String(q.minLabel) : null,
        maxLabel: q.maxLabel ? String(q.maxLabel) : null,
      })),
    }),
  ]);

  const survey = await prisma.survey.findUnique({
    where: { id },
    include: { questions: { orderBy: { order: "asc" } } },
  });
  return NextResponse.json({ survey });
}
