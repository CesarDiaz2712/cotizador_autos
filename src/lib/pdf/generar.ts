// Genera el PDF de una cotización guardada. Lo usan la descarga (RF-16) y el correo a ventas (RF-06, RF-19).
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { reconstruirCotizacion, type CopiaParametros } from "@/lib/cotizaciones";
import { CotizacionPDF, type DatosPdfCotizacion } from "@/lib/pdf/CotizacionPDF";

export interface DatosSolicitante {
  nombre: string;
  apellidos: string;
  fechaNacimiento: Date;
  celular: string;
  correo: string;
  estado: string;
}

export interface CotizacionConRelaciones {
  folio: string;
  creadoEn: Date;
  vigenteHasta: Date;
  autoDescripcion: string;
  tipoVehiculo: string;
  plazoMeses: number;
  modoSeguro: "CONTADO" | "CREDITO";
  parametros: unknown;
  lead: DatosSolicitante;
  /** Datos tal como se capturaron al crear la cotización; pueden diferir del lead (RF-18). */
  registroContacto?: DatosSolicitante | null;
  financiera: { nombre: string; tipo: "CASA" | "EXTERNA" };
}

export async function generarPdfCotizacion(cotizacion: CotizacionConRelaciones): Promise<Buffer> {
  const { resumen, tabla } = reconstruirCotizacion(cotizacion.parametros as CopiaParametros);
  // Cotizaciones anteriores a la migración no tienen registro: se usa el lead.
  const solicitante = cotizacion.registroContacto ?? cotizacion.lead;
  const datos: DatosPdfCotizacion = {
    folio: cotizacion.folio,
    emitidaEn: cotizacion.creadoEn,
    vigenteHasta: cotizacion.vigenteHasta,
    solicitante: {
      nombreCompleto: `${solicitante.nombre} ${solicitante.apellidos}`,
      fechaNacimiento: solicitante.fechaNacimiento,
      celular: solicitante.celular,
      correo: solicitante.correo,
      estado: solicitante.estado,
    },
    vehiculo: { descripcion: cotizacion.autoDescripcion, tipo: cotizacion.tipoVehiculo },
    financiera: { nombre: cotizacion.financiera.nombre, esExterna: cotizacion.financiera.tipo === "EXTERNA" },
    plazoMeses: cotizacion.plazoMeses,
    modoSeguro: cotizacion.modoSeguro,
    resumen,
    tabla,
  };
  return renderToBuffer(createElement(CotizacionPDF, { datos }) as Parameters<typeof renderToBuffer>[0]);
}
