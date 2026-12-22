/**
 * Marca más preguntas como obligatorias y convierte "Horarios habituales de
 * comida" al nuevo tipo `times` (reloj por fila). NO destructivo: solo UPDATE.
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

  // Preguntas que deben quedar como obligatorias (match por texto)
  const mustBeRequired: RegExp[] = [
    /nombre completo/i,
    /fecha de nacimiento/i,
    /sexo/i,
    /tel[eé]fono.*whats/i,
    /correo electr[oó]nico/i,
    /domicilio/i,
    /ocupaci[oó]n/i,
    /contacto de emergencia/i,
    /has entrenado anteriormente/i,
    /enfermedad o diagn[oó]stico/i,
    /hipertensi[oó]n|diabetes|cardi/i,
    /lesi[oó]n|dolor frecuente|cirug[ií]a/i,
    /medicamentos de forma habitual/i,
    /alergias o intolerancias/i,
    /cu[aá]ntas comidas realizas/i,
    /horarios habituales de comida/i,
    /litros de agua tomas/i,
    /horas duermes/i,
    /calidad de sue[ñn]o/i,
    /alcohol o tabaco/i,
    /trabajo implica/i,
    /principal objetivo/i,
    /cambiar o mejorar durante estos 90/i,
    /resultado te gustar[ií]a/i,
    /qu[eé] tan comprometido/i,
    /declaraci[oó]n|confirmo que la informaci[oó]n/i,
  ];

  let required = 0;
  let typeChanged = 0;

  for (const q of survey.questions) {
    const patch: Record<string, unknown> = {};

    // Marcar required
    if (!q.required && mustBeRequired.some((re) => re.test(q.question))) {
      patch.required = true;
    }

    // Convertir horarios al tipo times con 4 comidas
    if (/horarios habituales de comida/i.test(q.question) && q.type !== "times") {
      patch.type = "times";
      patch.options = JSON.stringify([
        "Desayuno",
        "Colación matutina",
        "Comida",
        "Colación vespertina",
        "Cena",
      ]);
      patch.helpText = "Toca el reloj y elige la hora de cada comida";
    }

    if (Object.keys(patch).length === 0) continue;
    await prisma.surveyQuestion.update({ where: { id: q.id }, data: patch });
    if (patch.required) required++;
    if (patch.type) typeChanged++;
    console.log(`✓ ${q.question.slice(0, 55)} → ${Object.keys(patch).join(", ")}`);
  }

  console.log(`\n✅ ${required} marcadas como obligatorias, ${typeChanged} con tipo cambiado.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
