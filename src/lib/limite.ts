// Límite de 5 leads por hora por IP (RNF-08).
// Con UPSTASH_REDIS_REST_URL y UPSTASH_REDIS_REST_TOKEN usa Upstash (necesario en Vercel);
// sin ellas usa memoria del proceso, válido solo para desarrollo local.
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const LIMITE = 5;
const VENTANA_MS = 60 * 60 * 1000;

let upstash: Ratelimit | null = null;
if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
  upstash = new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(LIMITE, "1 h"),
    prefix: "ac:leads",
  });
}

const memoria = new Map<string, number[]>();

export async function permitirLead(ip: string, ahora = Date.now()): Promise<boolean> {
  if (upstash) {
    const { success } = await upstash.limit(ip);
    return success;
  }
  const recientes = (memoria.get(ip) ?? []).filter((t) => ahora - t < VENTANA_MS);
  if (recientes.length >= LIMITE) {
    memoria.set(ip, recientes);
    return false;
  }
  recientes.push(ahora);
  memoria.set(ip, recientes);
  return true;
}

/** Solo para pruebas. */
export function reiniciarLimiteEnMemoria() {
  memoria.clear();
}
