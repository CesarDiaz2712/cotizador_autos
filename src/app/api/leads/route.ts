// POST /api/leads — Paso 1: guarda el registro de contacto y abre la sesión (RF-01 a RF-05, RF-18, RS-05)
// Si el celular o correo ya existen, la cotización se suma a ese lead SIN sobrescribir sus datos:
// lo capturado queda en un registro de contacto nuevo, que es el único visible en esta sesión.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { esquemaLead, erroresPorCampo } from "@/lib/validaciones";
import { verificarTurnstile } from "@/lib/turnstile";
import { permitirLead } from "@/lib/limite";
import { obtenerIp } from "@/lib/ip";
import { COOKIE_SESION, crearTokenSesion, opcionesCookie } from "@/lib/sesion";
import { edadCumplida } from "@/lib/calculo";

export async function POST(req: Request) {
  let cuerpo: unknown;
  try {
    cuerpo = await req.json();
  } catch {
    return NextResponse.json({ mensaje: "Solicitud inválida." }, { status: 400 });
  }

  // 1. Validación de formato (RF-03)
  const r = esquemaLead.safeParse(cuerpo);
  if (!r.success) {
    return NextResponse.json({ errores: erroresPorCampo(r.error) }, { status: 400 });
  }
  const d = r.data;
  const fechaNacimiento = new Date(`${d.fechaNacimiento}T00:00:00Z`);

  // 2. Edad mínima (RN-11): la más baja entre las financieras activas
  const { _min } = await prisma.financiera.aggregate({ where: { activa: true }, _min: { edadMinima: true } });
  const edadMinima = _min.edadMinima ?? 18;
  if (edadCumplida(fechaNacimiento, new Date()) < edadMinima) {
    return NextResponse.json(
      { errores: { fechaNacimiento: `Debes tener al menos ${edadMinima} años para cotizar.` } },
      { status: 400 },
    );
  }

  // 3. Captcha (RF-04) y límite por IP (RNF-08)
  const ip = obtenerIp(req);
  if (!(await verificarTurnstile(d.turnstileToken, ip))) {
    return NextResponse.json(
      { errores: { turnstileToken: "No pudimos confirmar que no eres un robot. Inténtalo de nuevo." } },
      { status: 403 },
    );
  }
  if (!(await permitirLead(ip))) {
    return NextResponse.json(
      { mensaje: "Recibimos demasiadas solicitudes desde tu red. Inténtalo más tarde." },
      { status: 429 },
    );
  }

  // 4. Crear o actualizar (RF-18: un lead por celular o correo)
  const datosComunes = {
    nombre: d.nombre,
    apellidos: d.apellidos,
    fechaNacimiento,
    estado: d.estado,
    avisoAceptadoEn: new Date(),
    avisoIp: ip,
    aceptaPromociones: d.aceptaPromociones,
    ...(d.utmSource && { utmSource: d.utmSource }),
    ...(d.utmMedium && { utmMedium: d.utmMedium }),
    ...(d.utmCampaign && { utmCampaign: d.utmCampaign }),
  };

  try {
    const existentes = await prisma.lead.findMany({
      where: { OR: [{ celular: d.celular }, { correo: d.correo }] },
      select: { id: true, celular: true },
    });

    // Si celular y correo pertenecen a leads distintos, manda el celular.
    const leadExistente = existentes.find((l) => l.celular === d.celular) ?? existentes[0];
    const datosRegistro = { ...datosComunes, celular: d.celular, correo: d.correo };

    const registro = leadExistente
      ? await prisma.registroContacto.create({
          data: { ...datosRegistro, leadId: leadExistente.id },
          select: { id: true, leadId: true },
        })
      : await prisma.$transaction(async (tx) => {
          const nuevo = await tx.lead.create({ data: datosRegistro, select: { id: true } });
          return tx.registroContacto.create({ data: { ...datosRegistro, leadId: nuevo.id }, select: { id: true, leadId: true } });
        });

    const res = NextResponse.json({ ok: true, nombre: d.nombre, existente: existentes.length > 0 });
    res.cookies.set(COOKIE_SESION, crearTokenSesion({ leadId: registro.leadId, registroId: registro.id }), opcionesCookie);
    return res;
  } catch (e) {
    console.error("Error al guardar el lead", e);
    return NextResponse.json({ mensaje: "No pudimos guardar tus datos. Inténtalo de nuevo." }, { status: 500 });
  }
}
