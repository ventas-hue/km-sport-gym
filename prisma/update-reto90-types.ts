/**
 * Migración NO destructiva para la encuesta Reto 90 Días:
 *   - Cambia tipos de texto plano a date/email/tel donde corresponde
 *   - Mejora el helpText de fecha de nacimiento
 *   - Marca la pregunta "Edad" como no obligatoria (se calcula desde la fecha)
 *
 * Solo hace UPDATEs. No elimina ninguna pregunta ni respuesta.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const survey = await prisma.survey.findUnique({
    where: { slug: "reto-90-dias-2027" },
    include: { questions: { orderBy: { order: "asc" } } },
  });
  if (!survey) {
    console.log("No existe la encuesta reto-90-dias-2027");
    return;
  }

  const updates: Array<{ match: RegExp; patch: Record<string, unknown> }> = [
    {
      match: /fecha de nacimiento/i,
      patch: {
        type: "date",
        helpText: "Calculamos tu edad automáticamente",
      },
    },
    {
      match: /tel[eé]fono\s*\/\s*whats/i,
      patch: { type: "tel" },
    },
    {
      match: /correo electr[oó]nico/i,
      patch: { type: "email" },
    },
    {
      // Hacer que la pregunta Edad quede como opcional
      // (se calcula automáticamente desde la fecha de nacimiento)
      match: /^edad$/i,
      patch: { required: false, helpText: "Se calcula desde tu fecha de nacimiento" },
    },
  ];

  let changed = 0;
  for (const q of survey.questions) {
    for (const rule of updates) {
      if (rule.match.test(q.question)) {
        await prisma.surveyQuestion.update({
          where: { id: q.id },
          data: rule.patch,
        });
        console.log(`✓ ${q.question.slice(0, 50)} → ${JSON.stringify(rule.patch)}`);
        changed++;
        break;
      }
    }
  }

  console.log(`\n✅ ${changed} preguntas actualizadas (sin borrar nada).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
