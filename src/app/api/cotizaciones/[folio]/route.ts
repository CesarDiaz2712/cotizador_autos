// GET /api/cotizaciones/[folio] — Vuelve a mostrar una cotización guardada, solo a su dueño (RS-05, RNF-11)
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { COOKIE_SESION, leerTokenSesion } from "@/lib/sesion";
import { puedeVerCotizacion, tokenDeLaUrl } from "@/lib/acceso";
import { reconstruirCotizacion, type CopiaParametros } from "@/lib/cotizaciones";

export async function GET(req: Request, { params }: { params: Promise<{ folio: string }> }) {
  const { folio } = await params;
  const almacenCookies = await cookies();
  const sesion = leerTokenSesion(almacenCookies.get(COOKIE_SESION)?.value);
  if (!sesion) {
    return NextResponse.json({ mensaje: "Tu sesión venció. Vuelve a capturar tus datos." }, { status: 401 });
  }

  const cotizacion = await prisma.cotizacion.findUnique({
    where: { folio },
    include: { financiera: { select: { nombre: true } } },
  });
  // Mismo mensaje si no existe, es de otra sesión o falta el código ?t=: no revelamos qué folios existen.
  if (!cotizacion || !puedeVerCotizacion(cotizacion, sesion, tokenDeLaUrl(req))) {
    return NextResponse.json({ mensaje: "No encontramos esa cotización." }, { status: 404 });
  }

  const copia = cotizacion.parametros as unknown as CopiaParametros;
  const { resumen, tabla } = reconstruirCotizacion(copia);

  return NextResponse.json({
    folio: cotizacion.folio,
    auto: cotizacion.autoDescripcion,
    tipoVehiculo: cotizacion.tipoVehiculo,
    financiera: cotizacion.financiera.nombre,
    modoSeguro: cotizacion.modoSeguro,
    plazoMeses: cotizacion.plazoMeses,
    creadaEn: cotizacion.creadoEn.toISOString(),
    vigenteHasta: cotizacion.vigenteHasta.toISOString(),
    contactoSolicitado: cotizacion.contactoSolicitadoEn !== null,
    resumen,
    tabla,
  });
}
