import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || `encuesta-${Date.now()}`;
}

export async function GET() {
  try {
    await requireSession(["admin", "coach"]);
  } catch {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const surveys = await prisma.survey.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { responses: true, questions: true } },
    },
  });
  return NextResponse.json({ surveys });
}

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession(["admin", "coach"]);
  } catch {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  if (!body?.title || typeof body.title !== "string") {
    return NextResponse.json({ error: "title_required" }, { status: 400 });
  }

  const base = slugify(body.title);
  let slug = base;
  let n = 1;
  while (await prisma.survey.findUnique({ where: { slug } })) {
    slug = `${base}-${n++}`;
  }

  const survey = await prisma.survey.create({
    data: {
      slug,
      title: body.title,
      description: body.description ?? null,
      coverEmoji: body.coverEmoji ?? null,
      requiresLogin: !!body.requiresLogin,
      thanksMessage: body.thanksMessage ?? null,
      createdBy: session.userId,
      questions: Array.isArray(body.questions)
        ? {
            create: body.questions.map((q: Record<string, unknown>, i: number) => ({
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
          }
        : undefined,
    },
    include: { questions: { orderBy: { order: "asc" } } },
  });

  return NextResponse.json({ survey }, { status: 201 });
}
