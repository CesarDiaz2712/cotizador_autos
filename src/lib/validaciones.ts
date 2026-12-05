// Esquemas de validación compartidos por navegador y servidor (RF-01 a RF-03)
import { z } from "zod";
import { ESTADOS_MX } from "./estados";

const texto = (campo: string, max: number) =>
  z
    .string({ error: `Escribe tu ${campo}.` })
    .trim()
    .min(2, `Escribe tu ${campo}.`)
    .max(max, `Tu ${campo} es demasiado largo.`)
    .regex(/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]+$/, `Tu ${campo} solo puede llevar letras.`);

export const esquemaLead = z.object({
  nombre: texto("nombre", 80),
  apellidos: texto("apellido", 120),
  fechaNacimiento: z.iso.date({ error: "Escribe tu fecha de nacimiento (AAAA-MM-DD)." }),
  celular: z
    .string({ error: "Escribe tu celular." })
    .transform((v) => v.replace(/\D/g, ""))
    .pipe(z.string().length(10, "El celular debe tener 10 dígitos.")),
  correo: z
    .string({ error: "Escribe tu correo." })
    .trim()
    .toLowerCase()
    .pipe(z.email("Escribe un correo válido.").max(160)),
  estado: z.enum(ESTADOS_MX, { error: "Elige tu estado de residencia." }),
  aceptaAviso: z.literal(true, { error: "Debes aceptar el aviso de privacidad para continuar." }),
  aceptaPromociones: z.boolean().default(false),
  turnstileToken: z.string({ error: "Confirma que no eres un robot." }).min(1, "Confirma que no eres un robot."),
  utmSource: z.string().max(100).optional(),
  utmMedium: z.string().max(100).optional(),
  utmCampaign: z.string().max(100).optional(),
});

export type DatosLead = z.infer<typeof esquemaLead>;

/** Convierte los errores de Zod en { campo: mensaje } para mostrarlos junto a cada campo (RI-03). */
export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const salida: Record<string, string> = {};
  for (const issue of error.issues) {
    const campo = String(issue.path[0] ?? "formulario");
    salida[campo] ??= issue.message;
  }
  return salida;
}
