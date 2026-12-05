// Conversión de registros de la base de datos a parámetros del motor de cálculo
import type { ParametrosFinanciera } from "@/lib/calculo";

/** Campos de la tabla `financieras` que usa el motor (los Decimal de Prisma se pasan como texto). */
interface RegistroFinanciera {
  clave: string;
  nombre: string;
  tasaAnual: { toString(): string };
  ivaIntereses: { toString(): string };
  comisionApertura: { toString(): string };
  ivaComision: { toString(): string };
  engancheMinimo: { toString(): string };
  plazosMeses: number[];
  seguroVidaAlMillar: { toString(): string };
  derechosPoliza: { toString(): string };
  ivaSeguroAuto: { toString(): string };
  montoMinimo: { toString(): string };
  montoMaximo: { toString(): string };
  edadMinima: number;
  edadMaximaAlTermino: number;
}

export function aParametrosMotor(registro: RegistroFinanciera): ParametrosFinanciera {
  return {
    clave: registro.clave,
    nombre: registro.nombre,
    tasaAnual: registro.tasaAnual.toString(),
    ivaIntereses: registro.ivaIntereses.toString(),
    comisionApertura: registro.comisionApertura.toString(),
    ivaComision: registro.ivaComision.toString(),
    engancheMinimo: registro.engancheMinimo.toString(),
    plazosMeses: [...registro.plazosMeses].sort((a, b) => a - b),
    seguroVidaAlMillar: registro.seguroVidaAlMillar.toString(),
    derechosPoliza: registro.derechosPoliza.toString(),
    ivaSeguroAuto: registro.ivaSeguroAuto.toString(),
    montoMinimo: registro.montoMinimo.toString(),
    montoMaximo: registro.montoMaximo.toString(),
    edadMinima: registro.edadMinima,
    edadMaximaAlTermino: registro.edadMaximaAlTermino,
  };
}
