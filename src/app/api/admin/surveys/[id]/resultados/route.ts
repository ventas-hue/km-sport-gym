import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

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
        orderBy: { submittedAt: "desc" },
        include: { answers: true },
      },
    },
  });
  if (!survey) return NextResponse.json({ error: "not_found" }, { status: 404 });

  // Build aggregated stats per question
  const stats = survey.questions.map((q) => {
    const answers = survey.responses
      .flatMap((r) => r.answers)
      .filter((a) => a.questionId === q.id);

    if (q.type === "rating" || q.type === "nps" || q.type === "scale") {
      const nums = answers
        .map((a) => a.valueNum)
        .filter((n): n is number => typeof n === "number");
      const avg =
        nums.length > 0 ? nums.reduce((s, n) => s + n, 0) / nums.length : null;
      const dist: Record<number, number> = {};
      const min = q.minValue ?? 1;
      const max = q.maxValue ?? (q.type === "nps" ? 10 : 5);
      for (let i = min; i <= max; i++) dist[i] = 0;
      for (const n of nums) dist[n] = (dist[n] ?? 0) + 1;
      return { questionId: q.id, kind: "numeric", avg, count: nums.length, dist };
    }

    if (q.type === "single_choice" || q.type === "multi_choice") {
      const counts: Record<string, number> = {};
      const options: string[] = q.options ? JSON.parse(q.options) : [];
      for (const opt of options) counts[opt] = 0;
      for (const a of answers) {
        if (q.type === "single_choice" && a.valueText) {
          counts[a.valueText] = (counts[a.valueText] ?? 0) + 1;
        } else if (q.type === "multi_choice" && a.valueJson) {
          try {
            const arr: string[] = JSON.parse(a.valueJson);
            for (const v of arr) counts[v] = (counts[v] ?? 0) + 1;
          } catch {}
        }
      }
      return {
        questionId: q.id,
        kind: "choice",
        counts,
        count: answers.length,
      };
    }

    // text
    const texts = answers
      .map((a) => a.valueText)
      .filter((t): t is string => typeof t === "string" && t.length > 0);
    return { questionId: q.id, kind: "text", count: texts.length, texts };
  });

  return NextResponse.json({
    survey: {
      id: survey.id,
      title: survey.title,
      slug: survey.slug,
      isActive: survey.isActive,
      totalResponses: survey.responses.length,
      questions: survey.questions,
      stats,
      responses: survey.responses.map((r) => ({
        id: r.id,
        submittedAt: r.submittedAt,
        clientName: r.clientName,
        clientPhone: r.clientPhone,
        answers: r.answers,
      })),
    },
  });
}
