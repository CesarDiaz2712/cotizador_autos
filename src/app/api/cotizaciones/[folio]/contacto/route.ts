// POST /api/cotizaciones/[folio]/contacto — Botón "Quiero que me contacten" (RF-19)
import { NextResponse, after } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { COOKIE_SESION, leerTokenSesion } from "@/lib/sesion";
import { puedeVerCotizacion, tokenDeLaUrl } from "@/lib/acceso";
import { enviarCorreoVentas } from "@/lib/correos";

export async function POST(req: Request, { params }: { params: Promise<{ folio: string }> }) {
  const { folio } = await params;
  const almacenCookies = await cookies();
  const sesion = leerTokenSesion(almacenCookies.get(COOKIE_SESION)?.value);
  if (!sesion) {
    return NextResponse.json({ mensaje: "Tu sesión venció. Vuelve a capturar tus datos." }, { status: 401 });
  }

  const cotizacion = await prisma.cotizacion.findUnique({
    where: { folio }, select: { id: true, leadId: true, registroContactoId: true, tokenAcceso: true },
  });
  if (!cotizacion || !puedeVerCotizacion(cotizacion, sesion, tokenDeLaUrl(req))) {
    return NextResponse.json({ mensaje: "No encontramos esa cotización." }, { status: 404 });
  }

  // Marca la solicitud solo si no se había hecho: un segundo clic no manda otro correo.
  const ahora = new Date();
  const { count } = await prisma.cotizacion.updateMany({
    where: { id: cotizacion.id, contactoSolicitadoEn: null },
    data: { contactoSolicitadoEn: ahora },
  });
  if (count === 0) {
    return NextResponse.json(
      { mensaje: "Ya registramos tu solicitud. Un asesor te contactará pronto." },
      { status: 409 },
    );
  }
  await prisma.lead.update({ where: { id: sesion.leadId }, data: { ultimaActividadEn: ahora } });

  // Correo prioritario, sin importar la regla de 7 días (RF-19)
  after(() => enviarCorreoVentas("SOLICITA_CONTACTO", cotizacion.id));

  return NextResponse.json({ ok: true, mensaje: "Listo, un asesor de AlejoCredi te contactará pronto." });
}
