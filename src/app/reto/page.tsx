import { redirect } from "next/navigation";

export const dynamic = "force-static";

/**
 * Atajo para compartir en WhatsApp:
 *   https://app-production-80897.up.railway.app/reto
 * Redirige al cuestionario del Reto 90 Días.
 */
export default function RetoShortlink() {
  redirect("/encuesta/reto-90-dias-2027");
}
