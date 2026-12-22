/**
 * Seed: Cuestionario Inicial - Reto 90 Días de Transformación
 * Crea la encuesta oficial de LM Sport Gym con todas sus preguntas.
 * Reutiliza el slug `reto-90-dias-2027` para ser idempotente.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type QSpec = {
  type:
    | "short_text"
    | "long_text"
    | "date"
    | "email"
    | "tel"
    | "number"
    | "single_choice"
    | "multi_choice"
    | "rating"
    | "nps"
    | "scale";
  question: string;
  helpText?: string;
  required?: boolean;
  options?: string[];
  minValue?: number;
  maxValue?: number;
  minLabel?: string;
  maxLabel?: string;
};

const QUESTIONS: QSpec[] = [
  // 1. DATOS PERSONALES
  { type: "short_text", question: "Nombre completo", required: true },
  {
    type: "date",
    question: "Fecha de nacimiento",
    helpText: "Calculamos tu edad automáticamente",
    required: true,
  },
  { type: "single_choice", question: "Sexo (opcional)", options: ["Mujer", "Hombre", "Prefiero no decir"] },
  {
    type: "tel",
    question: "Teléfono / WhatsApp",
    helpText: "A este número te contactaremos",
    required: true,
  },
  { type: "email", question: "Correo electrónico" },
  { type: "short_text", question: "Domicilio (localidad y colonia)" },
  { type: "short_text", question: "Ocupación / ¿A qué te dedicas?" },
  { type: "short_text", question: "Contacto de emergencia y teléfono", required: true },

  // 2. EXPERIENCIA Y SALUD
  { type: "single_choice", question: "¿Has entrenado anteriormente?", options: ["Sí", "No"], required: true },
  { type: "short_text", question: "Si sí, ¿qué tipo de entrenamiento?" },
  { type: "short_text", question: "¿Cuánto tiempo llevas sin entrenar? (si aplica)" },
  { type: "single_choice", question: "¿Tienes alguna enfermedad o diagnóstico médico?", options: ["Sí", "No"], required: true },
  { type: "long_text", question: "Si sí, ¿cuál?" },
  {
    type: "single_choice",
    question: "¿Tienes o has tenido hipertensión, diabetes, problemas cardíacos, respiratorios o de circulación?",
    options: ["Sí", "No"],
    required: true,
  },
  {
    type: "single_choice",
    question: "¿Tienes alguna lesión, dolor frecuente, cirugía o limitación de movimiento?",
    options: ["Sí", "No"],
    required: true,
  },
  { type: "long_text", question: "Si sí, describe" },
  { type: "single_choice", question: "¿Tomas medicamentos de forma habitual?", options: ["Sí", "No"], required: true },
  { type: "long_text", question: "Si sí, ¿cuáles?" },
  {
    type: "long_text",
    question: "¿Hay alguna otra condición que debamos conocer? (embarazo, posparto u otra)",
  },

  // 3. HÁBITOS Y ALIMENTACIÓN
  { type: "single_choice", question: "¿Tienes alergias o intolerancias alimentarias?", options: ["Sí", "No"], required: true },
  { type: "long_text", question: "Si sí, ¿cuáles?" },
  { type: "single_choice", question: "¿Cuántas comidas realizas normalmente al día?", options: ["1–2", "3", "4", "5 o más"], required: true },
  { type: "short_text", question: "¿Tienes alimentos que no consumes?" },
  {
    type: "long_text",
    question: "Horarios habituales de comida",
    helpText: "Ej. Desayuno 8am · Comida 2pm · Cena 8pm · Colaciones 11am y 5pm",
  },
  {
    type: "single_choice",
    question: "¿Cuántos litros de agua tomas al día?",
    options: ["Menos de 1", "1–2", "2–3", "Más de 3"],
    required: true,
  },
  { type: "single_choice", question: "¿Cuántas horas duermes por noche?", options: ["Menos de 5", "5–6", "7–8", "Más de 8"], required: true },
  { type: "single_choice", question: "Calidad de sueño", options: ["Buena", "Regular", "Mala"], required: true },
  { type: "single_choice", question: "¿Consumes alcohol o tabaco?", options: ["Sí", "No"], required: true },
  {
    type: "multi_choice",
    question: "¿Tu trabajo implica…? (puedes elegir varias)",
    options: ["Sentado(a)", "De pie", "Actividad física", "Horarios variables"],
  },

  // 4. OBJETIVOS Y COMPROMISO 2027
  {
    type: "long_text",
    question: "¿Cuál es tu principal objetivo de salud, físico y deportivo para 2027?",
    required: true,
  },
  { type: "long_text", question: "¿Qué te gustaría cambiar o mejorar durante estos 90 días?", required: true },
  { type: "long_text", question: "¿Qué resultado te gustaría lograr al finalizar el reto?" },
  {
    type: "scale",
    question: "¿Qué tan comprometido(a) estás con este reto?",
    required: true,
    minValue: 1,
    maxValue: 5,
    minLabel: "Poco",
    maxLabel: "Máximo compromiso",
  },
  { type: "long_text", question: "¿Hay algo más que debamos saber para apoyarte mejor?" },

  // DECLARACIÓN
  {
    type: "single_choice",
    question:
      "Declaración: confirmo que la información proporcionada es verdadera y completa. Me comprometo a informar al equipo de LM Sport Gym sobre cualquier cambio en mi estado de salud. Entiendo que si tengo una enfermedad, lesión o condición médica, debo consultar a un profesional de salud antes de iniciar o modificar mi actividad física.",
    options: ["Acepto y me comprometo"],
    required: true,
  },
];

async function main() {
  const SLUG = "reto-90-dias-2027";
  const TITLE = "Cuestionario Inicial · Reto 90 Días de Transformación";
  const DESCRIPTION =
    "Completa con honestidad. Tus respuestas nos ayudan a adaptar tu entrenamiento y orientación nutricional. Disciplina · Fuerza · Resultados.";
  const COVER_EMOJI = "🏆";
  const THANKS =
    "¡Gracias! Karla y el equipo revisarán tus respuestas y te contactarán por WhatsApp para arrancar tu Reto 90 Días. Nos vemos en el gym.";

  // Need a creator user. Prefer admin, fall back to first user.
  const creator =
    (await prisma.user.findFirst({ where: { role: "admin" } })) ??
    (await prisma.user.findFirst());
  if (!creator) {
    throw new Error("No existe ningún usuario para asignar como creador");
  }

  // Idempotent: delete existing with same slug before recreating.
  const existing = await prisma.survey.findUnique({ where: { slug: SLUG } });
  if (existing) {
    console.log(`→ Eliminando versión previa (${existing.id}) para recrear limpia…`);
    await prisma.survey.delete({ where: { id: existing.id } });
  }

  const survey = await prisma.survey.create({
    data: {
      slug: SLUG,
      title: TITLE,
      description: DESCRIPTION,
      coverEmoji: COVER_EMOJI,
      isActive: true,
      requiresLogin: false,
      thanksMessage: THANKS,
      createdBy: creator.id,
      questions: {
        create: QUESTIONS.map((q, i) => ({
          order: i,
          type: q.type,
          question: q.question,
          helpText: q.helpText ?? null,
          required: !!q.required,
          options: q.options ? JSON.stringify(q.options) : null,
          minValue: q.minValue ?? null,
          maxValue: q.maxValue ?? null,
          minLabel: q.minLabel ?? null,
          maxLabel: q.maxLabel ?? null,
        })),
      },
    },
  });

  console.log(`✅ Encuesta creada: ${survey.title}`);
  console.log(`   ID: ${survey.id}`);
  console.log(`   Slug: ${survey.slug}`);
  console.log(`   Preguntas: ${QUESTIONS.length}`);
  console.log(`   URL pública: /encuesta/${survey.slug}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
