// Reconstrucción de una cotización guardada a partir de su copia de parámetros (RN-06, RNF-11)
import { cotizar, type ParametrosFinanciera, type ResultadoCotizacion } from "@/lib/calculo";

/** Copia que se guarda en `cotizaciones.parametros` al crear la cotización. */
export interface CopiaParametros {
  financiera: ParametrosFinanciera;
  vigenciaDias: number;
  auto: {
    id: string;
    marca: string;
    modelo: string;
    version: string;
    anioModelo: number;
    tipoVehiculo: string;
    porcentajeSeguroAnual: string;
    precioLista: string;
  };
  entrada: {
    enganche: string;
    plazoMeses: number;
    modoSeguro: "CONTADO" | "CREDITO";
    fechaNacimiento: string; // AAAA-MM-DD
    fechaCotizacion: string; // ISO
  };
}

/** Vuelve a calcular la cotización con los mismos datos y parámetros: el resultado es idéntico al original. */
export function reconstruirCotizacion(copia: CopiaParametros): ResultadoCotizacion {
  return cotizar(
    {
      precio: copia.auto.precioLista,
      enganche: copia.entrada.enganche,
      plazoMeses: copia.entrada.plazoMeses,
      modoSeguro: copia.entrada.modoSeguro,
      porcentajeSeguroAnual: copia.auto.porcentajeSeguroAnual,
      fechaNacimiento: new Date(`${copia.entrada.fechaNacimiento}T00:00:00Z`),
      fechaCotizacion: new Date(copia.entrada.fechaCotizacion),
    },
    copia.financiera,
  );
}

export function describirAuto(auto: CopiaParametros["auto"]): string {
  return `${auto.marca} ${auto.modelo} ${auto.version} ${auto.anioModelo}`;
}
