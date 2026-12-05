// Correos al buzón de ventas con Resend (RF-06, RF-18, RF-19)
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { generarPdfCotizacion } from "@/lib/pdf/generar";
import { formatearFechaLarga, formatearPesos } from "@/lib/formato";

export type TipoCorreoVentas = "LEAD_NUEVO" | "LEAD_REACTIVADO" | "SOLICITA_CONTACTO";

const ASUNTO_POR_TIPO: Record<TipoCorreoVentas, string> = {
  LEAD_NUEVO: "Lead nuevo",
  LEAD_REACTIVADO: "Lead reactivado",
  SOLICITA_CONTACTO: "Solicita contacto",
};

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface DatosCorreo {
  tipo: TipoCorreoVentas;
  folio: string;
  nombreCompleto: string;
  celular: string;
  correo: string;
  estado: string;
  origen: string;
  auto: string;
  financiera: string;
  plazoMeses: number;
  enganche: string;
  pagoMes1: string;
  totalPagar: string;
  creadaEn: Date;
}

export function armarCorreo(datos: DatosCorreo): { asunto: string; html: string } {
  const asunto = `${ASUNTO_POR_TIPO[datos.tipo]} · ${datos.nombreCompleto} · ${datos.folio}`;
  const renglones: [string, string][] = [
    ["Nombre", datos.nombreCompleto],
    ["Celular", datos.celular],
    ["Correo", datos.correo],
    ["Estado", datos.estado],
    ["Origen", datos.origen],
    ["Folio", datos.folio],
    ["Auto", datos.auto],
    ["Financiera", datos.financiera],
    ["Plazo", `${datos.plazoMeses} meses`],
    ["Enganche", formatearPesos(datos.enganche)],
    ["Pago del Mes 1", formatearPesos(datos.pagoMes1)],
    ["Total a pagar", formatearPesos(datos.totalPagar)],
    ["Fecha", formatearFechaLarga(datos.creadaEn)],
  ];
  const aviso =
    datos.tipo === "SOLICITA_CONTACTO"
      ? `<p style="background:#FFF4E0;border-left:4px solid #C27C0E;padding:10px 12px;margin:0 0 16px"><strong>El prospecto pidió que lo contacten.</strong> Atiéndelo lo antes posible.</p>`
      : "";
  const filas = renglones
    .map(
      ([etiqueta, valor]) =>
        `<tr><td style="padding:6px 12px;color:#5B6B7A;border-bottom:1px solid #E3E8ED">${escaparHtml(etiqueta)}</td>` +
        `<td style="padding:6px 12px;font-weight:bold;border-bottom:1px solid #E3E8ED">${escaparHtml(valor)}</td></tr>`,
    )
    .join("");
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#1F2933;max-width:560px">
<h2 style="color:#12355B;margin:0 0 4px">${escaparHtml(ASUNTO_POR_TIPO[datos.tipo])}</h2>
<p style="color:#5B6B7A;margin:0 0 16px">Cotizador de Autos AlejoCredi</p>
${aviso}<table style="border-collapse:collapse;width:100%">${filas}</table>
<p style="color:#5B6B7A;font-size:12px;margin-top:16px">Se adjunta el PDF de la cotización.</p></div>`;
  return { asunto, html };
}

/**
 * Envía el correo al buzón de ventas con el PDF adjunto y lo registra en `envios_correo`.
 * Nunca lanza errores: si falla, queda registrado como FALLIDO para revisarlo.
 */
export async function enviarCorreoVentas(tipo: TipoCorreoVentas, cotizacionId: string): Promise<void> {
  const cotizacion = await prisma.cotizacion.findUnique({
    where: { id: cotizacionId },
    include: { lead: true, registroContacto: true, financiera: { select: { nombre: true, tipo: true } } },
  });
  if (!cotizacion) return;

  const destinatario = process.env.CORREO_BUZON_VENTAS ?? "";
  const registrar = (resultado: "ENVIADO" | "FALLIDO", detalle: { proveedorId?: string; error?: string }) =>
    prisma.envioCorreo.create({
      data: { leadId: cotizacion.leadId, cotizacionId, tipo, destinatario, resultado, ...detalle },
    });

  try {
    const apiKey = process.env.RESEND_API_KEY;
    const remitente = process.env.CORREO_REMITENTE;
    if (!apiKey || !remitente || !destinatario) {
      throw new Error("Faltan RESEND_API_KEY, CORREO_REMITENTE o CORREO_BUZON_VENTAS en las variables de entorno.");
    }

    const lead = cotizacion.registroContacto ?? cotizacion.lead; // datos de quien cotizó (RF-18)
    const origen = [lead.utmSource, lead.utmMedium, lead.utmCampaign].filter(Boolean).join(" / ") || "Directo";
    const { asunto, html } = armarCorreo({
      tipo,
      folio: cotizacion.folio,
      nombreCompleto: `${lead.nombre} ${lead.apellidos}`,
      celular: lead.celular,
      correo: lead.correo,
      estado: lead.estado,
      origen,
      auto: cotizacion.autoDescripcion,
      financiera: cotizacion.financiera.nombre,
      plazoMeses: cotizacion.plazoMeses,
      enganche: cotizacion.enganche.toString(),
      pagoMes1: cotizacion.pagoMes1.toString(),
      totalPagar: cotizacion.totalPagar.toString(),
      creadaEn: cotizacion.creadoEn,
    });
    const pdf = await generarPdfCotizacion(cotizacion);

    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send(
      {
        from: remitente,
        to: destinatario,
        replyTo: lead.correo,
        subject: asunto,
        html,
        attachments: [{ filename: `Cotizacion_${cotizacion.folio}.pdf`, content: pdf }],
      },
      { idempotencyKey: `${tipo}-${cotizacion.id}` }, // evita duplicados si se reintenta
    );
    if (error) throw new Error(error.message);

    await registrar("ENVIADO", { proveedorId: data.id });
    await prisma.lead.update({ where: { id: cotizacion.leadId }, data: { ultimoCorreoEn: new Date() } });
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : String(error);
    console.error(`No se pudo enviar el correo ${tipo} de ${cotizacion.folio}:`, mensaje);
    await registrar("FALLIDO", { error: mensaje.slice(0, 500) }).catch(() => {});
  }
}
