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
      _count: { select: { responses: true } },
    },
  });
  if (!survey) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ survey });
}

export async function PATCH(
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
  if (!body) return NextResponse.json({ error: "bad_body" }, { status: 400 });

  const updated = await prisma.survey.update({
    where: { id },
    data: {
      title: typeof body.title === "string" ? body.title : undefined,
      description: body.description === null ? null : body.description ?? undefined,
      coverEmoji: body.coverEmoji === null ? null : body.coverEmoji ?? undefined,
      isActive: typeof body.isActive === "boolean" ? body.isActive : undefined,
      requiresLogin:
        typeof body.requiresLogin === "boolean" ? body.requiresLogin : undefined,
      thanksMessage:
        body.thanksMessage === null ? null : body.thanksMessage ?? undefined,
      closesAt: body.closesAt ? new Date(body.closesAt) : undefined,
    },
  });
  return NextResponse.json({ survey: updated });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSession(["admin"]);
  } catch {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  await prisma.survey.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
