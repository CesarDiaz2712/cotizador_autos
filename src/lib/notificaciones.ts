// Reglas para decidir si se avisa a ventas (RF-06, RF-18).
// El envío del correo se implementa en el bloque 5 (Resend).

export const DIAS_PARA_REACTIVAR = 7;
const MS_POR_DIA = 24 * 60 * 60 * 1000;

export type TipoAvisoVentas = "LEAD_NUEVO" | "LEAD_REACTIVADO" | null;

/**
 * - Primera cotización del lead → LEAD_NUEVO.
 * - Vuelve a cotizar después de 7 días sin actividad → LEAD_REACTIVADO.
 * - Cualquier otro caso → sin correo.
 */
export function decidirAvisoVentas(
  cotizacionesPrevias: number,
  ultimaActividadEn: Date,
  ahora = new Date(),
): TipoAvisoVentas {
  if (cotizacionesPrevias === 0) return "LEAD_NUEVO";
  const diasSinActividad = (ahora.getTime() - ultimaActividadEn.getTime()) / MS_POR_DIA;
  return diasSinActividad > DIAS_PARA_REACTIVAR ? "LEAD_REACTIVADO" : null;
}
