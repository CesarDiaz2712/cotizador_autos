// GET /api/cotizaciones/[folio]/pdf — Descarga el PDF de la cotización, solo para su dueño (RF-16, RP-01 a RP-11)
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { COOKIE_SESION, leerTokenSesion } from "@/lib/sesion";
import { puedeVerCotizacion, tokenDeLaUrl } from "@/lib/acceso";
import { generarPdfCotizacion } from "@/lib/pdf/generar";

export async function GET(req: Request, { params }: { params: Promise<{ folio: string }> }) {
  const { folio } = await params;
  const almacenCookies = await cookies();
  const sesion = leerTokenSesion(almacenCookies.get(COOKIE_SESION)?.value);
  if (!sesion) {
    return NextResponse.json({ mensaje: "Tu sesión venció. Vuelve a capturar tus datos." }, { status: 401 });
  }

  const cotizacion = await prisma.cotizacion.findUnique({
    where: { folio },
    include: { lead: true, registroContacto: true, financiera: { select: { nombre: true, tipo: true } } },
  });
  if (!cotizacion || !puedeVerCotizacion(cotizacion, sesion, tokenDeLaUrl(req))) {
    return NextResponse.json({ mensaje: "No encontramos esa cotización." }, { status: 404 });
  }

  const pdf = await generarPdfCotizacion(cotizacion);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Cotizacion_${cotizacion.folio}.pdf"`, // RP-10
      "Cache-Control": "private, no-store",
    },
  });
}
