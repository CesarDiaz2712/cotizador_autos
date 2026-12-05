// Tipos del motor de cálculo del Cotizador AlejoCredi (ERS sección 4)

export type ModoSeguro = "CONTADO" | "CREDITO";

/** Valores numéricos como string o number: se convierten a Decimal internamente. */
export type Num = string | number;

/** Parámetros de una financiera (tabla `financieras`, ERS 4.1). Tasas en fracción: 0.149 = 14.9 %. */
export interface ParametrosFinanciera {
  clave: string;
  nombre: string;
  tasaAnual: Num;
  ivaIntereses: Num;
  comisionApertura: Num;
  ivaComision: Num;
  engancheMinimo: Num;
  plazosMeses: number[];
  seguroVidaAlMillar: Num; // pesos por cada $1,000 de saldo, por mes
  derechosPoliza: Num; // por año, antes de IVA
  ivaSeguroAuto: Num;
  montoMinimo: Num;
  montoMaximo: Num;
  edadMinima: number;
  edadMaximaAlTermino: number;
}

export interface EntradaCotizacion {
  precio: Num; // precio de lista del catálogo (IVA incluido)
  enganche: Num;
  plazoMeses: number;
  modoSeguro: ModoSeguro;
  porcentajeSeguroAnual: Num; // del tipo de vehículo: 0.045 = 4.5 %
  fechaNacimiento: Date;
  fechaCotizacion?: Date; // por defecto, hoy
}

export interface FilaAmortizacion {
  mes: number;
  saldoInicial: string;
  capital: string;
  interes: string;
  ivaInteres: string;
  seguroVida: string;
  renovacionSeguro: string;
  pagoTotal: string;
  saldoFinal: string;
}

export interface ResumenCotizacion {
  precio: string;
  enganche: string;
  porcentajeEnganche: string; // 0.2000
  primaSeguroAnual: string; // con derechos e IVA
  comisionSinIva: string;
  comisionConIva: string;
  montoFinanciado: string;
  tasaAnual: string;
  pagoCredito: string; // capital + interés + IVA, fijo
  pagoMes1: string;
  pagoMes13: string | null; // solo si el plazo pasa de 12 meses
  desembolsoInicial: string;
  totalPagar: string;
  totalSeguroVida: string;
  totalRenovacionesEnTabla: string; // renovaciones cobradas en mensualidades (seguro a crédito)
  renovacionesDeContado: string; // renovaciones que se pagan aparte en cada aniversario (seguro de contado)
  cat: string; // 0.1720 = 17.20 %
}

export interface ResultadoCotizacion {
  resumen: ResumenCotizacion;
  tabla: FilaAmortizacion[];
}

export type CodigoError =
  | "EDAD_MINIMA"
  | "EDAD_MAXIMA"
  | "ENGANCHE_MINIMO"
  | "ENGANCHE_MAYOR_PRECIO"
  | "PLAZO_NO_PERMITIDO"
  | "MONTO_MINIMO"
  | "MONTO_MAXIMO";

export interface ErrorValidacion {
  codigo: CodigoError;
  mensaje: string;
}
