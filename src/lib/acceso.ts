// Regla única de acceso a una cotización guardada (RF-16, RS-05):
// 1. la sesión debe ser del mismo lead,
// 2. la cotización debe haberse creado en esa misma sesión (mismo registro de contacto) y
// 3. la solicitud debe traer el código de acceso aleatorio de la cotización.
// Así no basta con conocer el celular de alguien ni con adivinar el folio.
import { timingSafeEqual } from "node:crypto";
import type { Sesion } from "@/lib/sesion";

interface CotizacionProtegida {
  leadId: string;
  registroContactoId: string | null;
  tokenAcceso: string;
}

function mismoTexto(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export function puedeVerCotizacion<T extends CotizacionProtegida>(
  cotizacion: T | null,
  sesion: Sesion,
  tokenAcceso: string | null,
): cotizacion is T {
  if (!cotizacion || !tokenAcceso) return false;
  return (
    cotizacion.leadId === sesion.leadId &&
    cotizacion.registroContactoId === sesion.registroId &&
    mismoTexto(cotizacion.tokenAcceso, tokenAcceso)
  );
}

/** Lee el código de acceso de la URL: /api/cotizaciones/COT-2026-000001/pdf?t=… */
export function tokenDeLaUrl(req: Request): string | null {
  return new URL(req.url).searchParams.get("t");
}
