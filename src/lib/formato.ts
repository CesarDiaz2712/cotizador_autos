// Formatos para mostrar montos, porcentajes y fechas al prospecto (RI-07)
const formatoPesos = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const ZONA_HORARIA = "America/Mexico_City";

/** "8850.05" → "$8,850.05" */
export function formatearPesos(monto: string | number): string {
  return formatoPesos.format(Number(monto));
}

/** "0.1490" → "14.9 %"; con decimales = 2 → "14.90 %" */
export function formatearPorcentaje(fraccion: string | number, decimales = 1): string {
  return `${(Number(fraccion) * 100).toFixed(decimales)} %`;
}

/** Fecha larga en español: "4 de diciembre de 2026" */
export function formatearFechaLarga(fecha: Date | string): string {
  return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: ZONA_HORARIA }).format(
    new Date(fecha),
  );
}

/** Fecha sin hora (fecha de nacimiento guardada en UTC): "10/05/1990" */
export function formatearFechaCorta(fecha: Date | string): string {
  return new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(
    new Date(fecha),
  );
}

const formatoPesosEnteros = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** "8850.05" → "$8,850" (redondeado; para cifras de referencia y comparadores) */
export function formatearPesosEnteros(monto: string | number): string {
  return formatoPesosEnteros.format(Number(monto));
}
