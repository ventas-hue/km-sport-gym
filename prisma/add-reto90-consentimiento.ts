/**
 * Agrega la pregunta de CONSENTIMIENTO + FIRMA al final del Reto 90 Días.
 * No destructivo: solo crea una pregunta nueva si no existe.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const CONSENT_TEXT = `CONSENTIMIENTO DE PARTICIPACIÓN — RETO 90 DÍAS DE TRANSFORMACIÓN
LM Sport Gym · Irimbo, Michoacán

Al firmar este consentimiento manifiesto que:

1. Participo de forma VOLUNTARIA en el Reto 90 Días de Transformación
   de LM Sport Gym.

2. La información proporcionada en este cuestionario es VERÍDICA y
   completa. He declarado todas las condiciones médicas, lesiones,
   medicamentos y antecedentes relevantes que conozco.

3. Entiendo que la actividad física implica riesgos inherentes. Me
   comprometo a INFORMAR al coach de cualquier molestia, dolor o
   cambio en mi estado de salud durante el reto.

4. Si estoy bajo tratamiento médico, embarazo, posparto o tengo una
   condición de salud, consulté o consultaré a mi médico antes de
   iniciar o continuar el programa.

5. Me comprometo a seguir las indicaciones del coach en cuanto a
   entrenamiento, alimentación, descanso e hidratación.

6. Autorizo a LM Sport Gym a usar mis datos de contacto únicamente
   para coordinar mi plan dentro del reto y a resguardar mi
   información conforme a la Ley Federal de Protección de Datos
   Personales en Posesión de los Particulares.

7. Entiendo que este reto NO sustituye consulta médica ni nutricional
   profesional y es un programa de acondicionamiento físico.

Al marcar la casilla y firmar abajo, confirmo que leí, entendí y
acepto este consentimiento.`;

async function main() {
  const survey = await prisma.survey.findUnique({
    where: { slug: "reto-90-dias-2027" },
    include: { questions: { orderBy: { order: "asc" } } },
  });
  if (!survey) {
    console.log("No existe la encuesta reto-90-dias-2027");
    return;
  }

  // ¿Ya existe una pregunta de firma?
  const existing = survey.questions.find((q) => q.type === "signature");
  if (existing) {
    // Actualiza el texto del consentimiento por si cambió
    await prisma.surveyQuestion.update({
      where: { id: existing.id },
      data: { helpText: CONSENT_TEXT, required: true },
    });
    console.log(`✓ Consentimiento ya existía (${existing.id}), texto actualizado`);
    return;
  }

  // Nueva pregunta al final (orden = último + 1)
  const maxOrder = survey.questions.reduce((m, q) => Math.max(m, q.order), 0);
  const created = await prisma.surveyQuestion.create({
    data: {
      surveyId: survey.id,
      order: maxOrder + 1,
      type: "signature",
      question: "Consentimiento de participación",
      helpText: CONSENT_TEXT,
      required: true,
    },
  });
  console.log(`✓ Pregunta de consentimiento creada (${created.id}) al final.`);
  console.log(`  Orden: ${created.order}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
