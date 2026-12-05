// Verificación del captcha Cloudflare Turnstile en el servidor (RF-04)
const URL_VERIFICACION = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function verificarTurnstile(token: string, ip?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) throw new Error("Falta TURNSTILE_SECRET_KEY en las variables de entorno.");
  const cuerpo = new URLSearchParams({ secret, response: token });
  if (ip) cuerpo.set("remoteip", ip);
  try {
    const r = await fetch(URL_VERIFICACION, { method: "POST", body: cuerpo });
    const datos = (await r.json()) as { success?: boolean };
    return datos.success === true;
  } catch {
    return false;
  }
}
