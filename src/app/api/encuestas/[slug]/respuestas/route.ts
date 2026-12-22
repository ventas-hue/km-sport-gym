import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

interface AnswerInput {
  questionId: string;
  valueText?: string | null;
  valueNum?: number | null;
  valueJson?: string[] | null;
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const survey = await prisma.survey.findUnique({
    where: { slug },
    include: { questions: true },
  });
  if (!survey) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!survey.isActive)
    return NextResponse.json({ error: "closed" }, { status: 403 });
  if (survey.closesAt && survey.closesAt < new Date())
    return NextResponse.json({ error: "closed" }, { status: 403 });

  const session = await getSession();
  if (survey.requiresLogin && !session) {
    return NextResponse.json({ error: "login_required" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body?.answers || !Array.isArray(body.answers)) {
    return NextResponse.json({ error: "answers_required" }, { status: 400 });
  }

  // Validate required questions
  const questionMap = new Map(survey.questions.map((q) => [q.id, q]));
  for (const q of survey.questions) {
    if (!q.required) continue;
    const a = (body.answers as AnswerInput[]).find((x) => x.questionId === q.id);
    const hasValue =
      a &&
      ((a.valueText && a.valueText.trim().length > 0) ||
        typeof a.valueNum === "number" ||
        (Array.isArray(a.valueJson) && a.valueJson.length > 0));
    if (!hasValue) {
      return NextResponse.json(
        { error: "missing_required", questionId: q.id },
        { status: 400 }
      );
    }
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "";
  const ipHash = ip
    ? createHash("sha256").update(`${ip}:${survey.id}`).digest("hex").slice(0, 32)
    : null;

  // Find client via session if available
  let clientId: string | null = null;
  if (session) {
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { clientId: true },
    });
    clientId = user?.clientId ?? null;
  }

  // Anti-duplicado: por teléfono (normalizado), por clientId o por IP
  const rawPhone = typeof body.clientPhone === "string" ? body.clientPhone : "";
  const normalizedPhone = rawPhone.replace(/\D+/g, "");

  const dupChecks: Array<Record<string, string | null>> = [];
  if (clientId) dupChecks.push({ clientId });
  if (normalizedPhone.length >= 8) dupChecks.push({ clientPhone: normalizedPhone });
  if (ipHash) dupChecks.push({ ipHash });

  if (dupChecks.length > 0) {
    const existing = await prisma.surveyResponse.findFirst({
      where: {
        surveyId: survey.id,
        completedAt: { not: null },
        OR: dupChecks,
      },
      select: { id: true, submittedAt: true },
    });
    if (existing) {
      return NextResponse.json(
        {
          error: "duplicate",
          message: "Esta encuesta ya fue respondida desde este dispositivo o con este número.",
          submittedAt: existing.submittedAt,
        },
        { status: 409 }
      );
    }
  }

  const response = await prisma.surveyResponse.create({
    data: {
      surveyId: survey.id,
      clientId,
      clientName: typeof body.clientName === "string" ? body.clientName : null,
      clientPhone: normalizedPhone.length >= 8 ? normalizedPhone : null,
      submittedAt: new Date(),
      completedAt: new Date(),
      ipHash,
      userAgent: req.headers.get("user-agent")?.slice(0, 200) ?? null,
      answers: {
        create: (body.answers as AnswerInput[])
          .filter((a) => questionMap.has(a.questionId))
          .map((a) => ({
            questionId: a.questionId,
            valueText:
              typeof a.valueText === "string" ? a.valueText.slice(0, 5000) : null,
            valueNum: typeof a.valueNum === "number" ? a.valueNum : null,
            valueJson:
              Array.isArray(a.valueJson) && a.valueJson.length > 0
                ? JSON.stringify(a.valueJson.slice(0, 50))
                : null,
          })),
      },
    },
  });

  return NextResponse.json(
    { ok: true, responseId: response.id, thanksMessage: survey.thanksMessage },
    { status: 201 }
  );
}
