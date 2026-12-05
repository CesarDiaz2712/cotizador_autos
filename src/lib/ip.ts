// IP del cliente detrás del proxy de Vercel
export function obtenerIp(req: Request): string {
  const reenviada = req.headers.get("x-forwarded-for");
  if (reenviada) return reenviada.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "0.0.0.0";
}
