// POST /api/cotizaciones — Calcula, asigna folio y guarda la cotización oficial (RF-13, RN-06, RN-07)
import { NextResponse, after } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { COOKIE_SESION, leerTokenSesion } from "@/lib/sesion";
import { cotizar, validar } from "@/lib/calculo";
import { aParametrosMotor } from "@/lib/parametros";
import { siguienteFolio } from "@/lib/folios";
import { decidirAvisoVentas } from "@/lib/notificaciones";
import { describirAuto, type CopiaParametros } from "@/lib/cotizaciones";
import { erroresPorCampo } from "@/lib/validaciones";
import { enviarCorreoVentas } from "@/lib/correos";

const MS_POR_DIA = 24 * 60 * 60 * 1000;

const esquemaSolicitud = z.object({
  autoId: z.string({ error: "Elige un auto del catálogo." }).min(1, "Elige un auto del catálogo."),
  financieraClave: z.string({ error: "Elige una financiera." }).min(1, "Elige una financiera."),
  enganche: z.coerce.number({ error: "Escribe el enganche." }).positive("Escribe el enganche."),
  plazoMeses: z.coerce.number({ error: "Elige un plazo." }).int("Elige un plazo."),
  modoSeguro: z.enum(["CONTADO", "CREDITO"], { error: "Elige cómo pagar el seguro de auto." }),
});

export async function POST(req: Request) {
  // 1. Sesión del prospecto (RF-05)
  const almacenCookies = await cookies();
  const sesion = leerTokenSesion(almacenCookies.get(COOKIE_SESION)?.value);
  if (!sesion) {
    return NextResponse.json({ mensaje: "Tu sesión venció. Vuelve a capturar tus datos para cotizar." }, { status: 401 });
  }

  // 2. Formato de la solicitud
  let cuerpo: unknown;
  try {
    cuerpo = await req.json();
  } catch {
    return NextResponse.json({ mensaje: "Solicitud inválida." }, { status: 400 });
  }
  const resultadoFormato = esquemaSolicitud.safeParse(cuerpo);
  if (!resultadoFormato.success) {
    return NextResponse.json({ errores: erroresPorCampo(resultadoFormato.error) }, { status: 400 });
  }
  const solicitud = resultadoFormato.data;

  // 3. Datos oficiales desde la base de datos: nunca del navegador (RS-04)
  // La edad sale del registro de ESTA sesión (lo que capturó quien está cotizando)
  const [lead, registro, auto, financiera] = await Promise.all([
    prisma.lead.findUnique({
      where: { id: sesion.leadId },
      select: { id: true, ultimaActividadEn: true, _count: { select: { cotizaciones: true } } },
    }),
    prisma.registroContacto.findUnique({ where: { id: sesion.registroId }, select: { id: true, leadId: true, fechaNacimiento: true } }),
    prisma.auto.findUnique({ where: { id: solicitud.autoId }, include: { tipoVehiculo: true } }),
    prisma.financiera.findUnique({ where: { clave: solicitud.financieraClave } }),
  ]);

  if (!lead || !registro || registro.leadId !== lead.id) {
    return NextResponse.json({ mensaje: "Tu sesión venció. Vuelve a capturar tus datos para cotizar." }, { status: 401 });
  }
  if (!auto || !auto.activo) {
    return NextResponse.json({ errores: { autoId: "Ese auto ya no está disponible. Elige otro." } }, { status: 400 });
  }
  if (!financiera || !financiera.activa) {
    return NextResponse.json({ errores: { financieraClave: "Esa financiera no está disponible." } }, { status: 400 });
  }

  // 4. Reglas de negocio (RN-01, RN-02, RN-11, RN-13)
  const ahora = new Date();
  const parametros = aParametrosMotor(financiera);
  const entrada = {
    precio: auto.precioLista.toString(),
    enganche: solicitud.enganche.toFixed(2),
    plazoMeses: solicitud.plazoMeses,
    modoSeguro: solicitud.modoSeguro,
    porcentajeSeguroAnual: auto.tipoVehiculo.porcentajeSeguroAnual.toString(),
    fechaNacimiento: registro.fechaNacimiento,
    fechaCotizacion: ahora,
  };
  const erroresNegocio = validar(entrada, parametros);
  if (erroresNegocio.length > 0) {
    return NextResponse.json({ erroresNegocio }, { status: 400 });
  }

  // 5. Cálculo oficial
  const { resumen, tabla } = cotizar(entrada, parametros);

  const copiaParametros: CopiaParametros = {
    financiera: parametros,
    vigenciaDias: financiera.vigenciaDias,
    auto: {
      id: auto.id,
      marca: auto.marca,
      modelo: auto.modelo,
      version: auto.version,
      anioModelo: auto.anioModelo,
      tipoVehiculo: auto.tipoVehiculo.nombre,
      porcentajeSeguroAnual: entrada.porcentajeSeguroAnual,
      precioLista: entrada.precio,
    },
    entrada: {
      enganche: entrada.enganche,
      plazoMeses: entrada.plazoMeses,
      modoSeguro: entrada.modoSeguro,
      fechaNacimiento: registro.fechaNacimiento.toISOString().slice(0, 10),
      fechaCotizacion: ahora.toISOString(),
    },
  };
  const vigenteHasta = new Date(ahora.getTime() + financiera.vigenciaDias * MS_POR_DIA);
  const avisoVentas = decidirAvisoVentas(lead._count.cotizaciones, lead.ultimaActividadEn, ahora);

  // 6. Folio y guardado en una sola transacción (RN-07)
  try {
    const cotizacion = await prisma.$transaction(async (tx) => {
      const folio = await siguienteFolio(tx, ahora);
      const creada = await tx.cotizacion.create({
        data: {
          folio,
          leadId: lead.id,
          registroContactoId: registro.id,
          autoId: auto.id,
          financieraId: financiera.id,
          autoDescripcion: describirAuto(copiaParametros.auto),
          tipoVehiculo: auto.tipoVehiculo.nombre,
          precio: resumen.precio,
          enganche: resumen.enganche,
          plazoMeses: entrada.plazoMeses,
          modoSeguro: entrada.modoSeguro,
          montoFinanciado: resumen.montoFinanciado,
          comisionConIva: resumen.comisionConIva,
          primaSeguroAnual: resumen.primaSeguroAnual,
          pagoCredito: resumen.pagoCredito,
          pagoMes1: resumen.pagoMes1,
          pagoMes13: resumen.pagoMes13,
          desembolsoInicial: resumen.desembolsoInicial,
          totalPagar: resumen.totalPagar,
          cat: resumen.cat,
          parametros: copiaParametros as object,
          vigenteHasta,
        },
        select: { id: true, folio: true, tokenAcceso: true },
      });
      await tx.lead.update({ where: { id: lead.id }, data: { ultimaActividadEn: ahora } });
      return creada;
    });

    // Correo a ventas con el PDF (RF-06, RF-18). Se envía después de responder: el prospecto no espera.
    if (avisoVentas) {
      after(() => enviarCorreoVentas(avisoVentas, cotizacion.id));
    }

    return NextResponse.json({
      folio: cotizacion.folio,
      tokenAcceso: cotizacion.tokenAcceso, // necesario para ver, descargar el PDF y pedir contacto (RS-05)
      auto: describirAuto(copiaParametros.auto),
      tipoVehiculo: auto.tipoVehiculo.nombre,
      financiera: financiera.nombre,
      modoSeguro: entrada.modoSeguro,
      plazoMeses: entrada.plazoMeses,
      vigenteHasta: vigenteHasta.toISOString(),
      avisoVentas,
      resumen,
      tabla,
    });
  } catch (error) {
    console.error("Error al guardar la cotización", error);
    return NextResponse.json({ mensaje: "No pudimos guardar tu cotización. Inténtalo de nuevo." }, { status: 500 });
  }
}
