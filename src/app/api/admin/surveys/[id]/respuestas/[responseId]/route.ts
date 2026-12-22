import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

// GET: una respuesta completa con los valores de cada pregunta
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; responseId: string }> }
) {
  try {
    await requireSession(["admin", "coach"]);
  } catch {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id, responseId } = await params;
  const response = await prisma.surveyResponse.findFirst({
    where: { id: responseId, surveyId: id },
    include: {
      answers: true,
      survey: { include: { questions: { orderBy: { order: "asc" } } } },
    },
  });
  if (!response) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ response });
}

// PATCH: editar metadatos (nombre, teléfono) o respuestas individuales
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; responseId: string }> }
) {
  try {
    await requireSession(["admin", "coach"]);
  } catch {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id, responseId } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "bad_body" }, { status: 400 });

  // Verificar que la respuesta pertenece a esa encuesta
  const existing = await prisma.surveyResponse.findFirst({
    where: { id: responseId, surveyId: id },
  });
  if (!existing) return NextResponse.json({ error: "not_found" }, { status: 404 });

  // Actualizar meta
  if (body.clientName !== undefined || body.clientPhone !== undefined) {
    await prisma.surveyResponse.update({
      where: { id: responseId },
      data: {
        clientName: body.clientName ?? undefined,
        clientPhone: body.clientPhone ?? undefined,
      },
    });
  }

  // Actualizar answers: array de { questionId, valueText?, valueNum?, valueJson? }
  if (Array.isArray(body.answers)) {
    for (const a of body.answers) {
      if (!a.questionId) continue;
      const existingAns = await prisma.surveyAnswer.findFirst({
        where: { responseId, questionId: a.questionId },
      });
      const data = {
        valueText: a.valueText === undefined ? undefined : a.valueText,
        valueNum: a.valueNum === undefined ? undefined : a.valueNum,
        valueJson:
          a.valueJson === undefined
            ? undefined
            : Array.isArray(a.valueJson)
              ? JSON.stringify(a.valueJson)
              : a.valueJson,
      };
      if (existingAns) {
        await prisma.surveyAnswer.update({
          where: { id: existingAns.id },
          data,
        });
      } else {
        await prisma.surveyAnswer.create({
          data: { responseId, questionId: a.questionId, ...data },
        });
      }
    }
  }

  const updated = await prisma.surveyResponse.findUnique({
    where: { id: responseId },
    include: { answers: true },
  });
  return NextResponse.json({ response: updated });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; responseId: string }> }
) {
  try {
    await requireSession(["admin"]);
  } catch {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id, responseId } = await params;
  await prisma.surveyResponse.deleteMany({
    where: { id: responseId, surveyId: id },
  });
  return NextResponse.json({ ok: true });
}
