import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import SurveyRunner from "@/components/SurveyRunner";

export const dynamic = "force-dynamic";

export default async function SurveyPublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const survey = await prisma.survey.findUnique({
    where: { slug },
    include: { questions: { orderBy: { order: "asc" } } },
  });
  if (!survey) notFound();

  const isClosed =
    !survey.isActive || (survey.closesAt && survey.closesAt < new Date());

  if (isClosed) {
    return (
      <div className="min-h-dvh grid place-items-center bg-black text-white p-8 text-center">
        <div>
          <h1 className="text-3xl font-semibold">Encuesta cerrada</h1>
          <p className="mt-3 text-white/60">
            Esta encuesta ya no está disponible. Gracias por tu interés.
          </p>
          <Link
            href="/"
            className="mt-8 inline-flex h-11 items-center rounded-full border border-white/15 bg-white/[0.04] px-5 text-sm font-medium hover:bg-white/[0.08] transition"
          >
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  if (survey.questions.length === 0) {
    return (
      <div className="min-h-dvh grid place-items-center bg-black text-white p-8 text-center">
        <div>
          <h1 className="text-3xl font-semibold">Encuesta sin preguntas</h1>
          <p className="mt-3 text-white/60">
            El coach aún no agregó preguntas a esta encuesta.
          </p>
        </div>
      </div>
    );
  }

  const data = {
    id: survey.id,
    slug: survey.slug,
    title: survey.title,
    description: survey.description,
    coverEmoji: survey.coverEmoji,
    thanksMessage: survey.thanksMessage,
    questions: survey.questions.map((q) => ({
      id: q.id,
      type: q.type,
      question: q.question,
      helpText: q.helpText,
      required: q.required,
      options: q.options,
      minValue: q.minValue,
      maxValue: q.maxValue,
      minLabel: q.minLabel,
      maxLabel: q.maxLabel,
    })),
  };

  return <SurveyRunner survey={data} requireName={!survey.requiresLogin} />;
}
