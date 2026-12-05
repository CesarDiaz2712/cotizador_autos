// Tipos de las respuestas de la API que usa el asistente
import type { FilaAmortizacion, ParametrosFinanciera, ResumenCotizacion } from "@/lib/calculo";

export interface SesionActiva {
  nombre: string;
  fechaNacimiento: string; // AAAA-MM-DD
}

export interface VersionCatalogo {
  id: string;
  version: string;
  anioModelo: number;
  precioLista: string;
  tipoVehiculo: string;
  porcentajeSeguroAnual: string;
  imagenUrl: string | null;
}
export interface MarcaCatalogo {
  marca: string;
  modelos: { modelo: string; versiones: VersionCatalogo[] }[];
}

export interface FinancieraPublica extends ParametrosFinanciera {
  tipo: "CASA" | "EXTERNA";
  vigenciaDias: number;
}

export type ModoSeguro = "CONTADO" | "CREDITO";

/** Lo que el prospecto eligió en el paso 2; se conserva al recotizar (RF-17). */
export interface SeleccionCotizacion {
  marca: string;
  modelo: string;
  autoId: string;
  financieraClave: string;
  plazoMeses: number;
  enganche: number;
  modoSeguro: ModoSeguro;
}

export interface CotizacionGuardada {
  folio: string;
  /** Código aleatorio que el servidor exige para el PDF y la solicitud de contacto. */
  tokenAcceso: string;
  auto: string;
  tipoVehiculo: string;
  financiera: string;
  modoSeguro: ModoSeguro;
  plazoMeses: number;
  vigenteHasta: string;
  resumen: ResumenCotizacion;
  tabla: FilaAmortizacion[];
}

export interface ErrorNegocio {
  codigo: string;
  mensaje: string;
}
