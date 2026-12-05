// Sesión del prospecto: cookie firmada (HMAC-SHA256) con vigencia de 24 h desde el último acceso (RF-05, RF-17).
// Guarda el lead y el registro de contacto de ESTA visita: solo las cotizaciones creadas con ese
// registro son visibles en la sesión, aunque el celular o correo ya existieran (RS-05).
import { createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE_SESION = "ac_sesion";
export const DURACION_SESION_SEG = 24 * 60 * 60;

export interface Sesion {
  leadId: string;
  registroId: string;
}

interface ContenidoSesion extends Sesion {
  exp: number; // segundos desde 1970
}

function secreto(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("Falta SESSION_SECRET (mínimo 32 caracteres) en las variables de entorno.");
  return s;
}

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const firmar = (datos: string) => createHmac("sha256", secreto()).update(datos).digest("base64url");

export function crearTokenSesion(sesion: Sesion, ahora = Date.now()): string {
  const contenido: ContenidoSesion = { ...sesion, exp: Math.floor(ahora / 1000) + DURACION_SESION_SEG };
  const datos = b64(JSON.stringify(contenido));
  return `${datos}.${firmar(datos)}`;
}

/** Devuelve la sesión si la firma es válida y no ha vencido; si no, null. */
export function leerTokenSesion(token: string | undefined, ahora = Date.now()): Sesion | null {
  if (!token) return null;
  const [datos, firma] = token.split(".");
  if (!datos || !firma) return null;
  const esperada = Buffer.from(firmar(datos));
  const recibida = Buffer.from(firma);
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) return null;
  try {
    const c = JSON.parse(Buffer.from(datos, "base64url").toString()) as ContenidoSesion;
    if (typeof c.leadId !== "string" || typeof c.registroId !== "string" || c.exp * 1000 < ahora) return null;
    return { leadId: c.leadId, registroId: c.registroId };
  } catch {
    return null;
  }
}

export const opcionesCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: DURACION_SESION_SEG,
};
