// Motor de cálculo del Cotizador AlejoCredi (ERS sección 4: RN-01 a RN-13, fórmulas 4.3)
// Funciones puras: no usan base de datos ni red. Se usan igual en servidor y navegador.
import Decimal from "decimal.js";
import type {
  EntradaCotizacion,
  ErrorValidacion,
  FilaAmortizacion,
  Num,
  ParametrosFinanciera,
  ResultadoCotizacion,
} from "./tipos";

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

const MESES_POR_ANIO = 12;
const PESOS_POR_MILLAR = 1000;

// ---------- Utilidades de formato y redondeo ----------

function aDecimal(valor: Num | Decimal): Decimal {
  return new Decimal(valor);
}

function redondearACentavos(monto: Decimal): Decimal {
  return monto.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/** "1234.5" → "1234.50" (para guardar y enviar en la API). */
function montoComoTexto(monto: Decimal): string {
  return redondearACentavos(monto).toFixed(2);
}

/** 1234.5 → "$1,234.50" (para mensajes al prospecto). */
function formatearPesos(monto: Decimal): string {
  const montoRedondeado = redondearACentavos(monto).toNumber();
  return "$" + montoRedondeado.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ---------- Edad (RN-11) ----------

/** Años cumplidos a una fecha. */
export function edadCumplida(fechaNacimiento: Date, fechaReferencia: Date): number {
  let edadEnAnios = fechaReferencia.getUTCFullYear() - fechaNacimiento.getUTCFullYear();
  const mesReferencia = fechaReferencia.getUTCMonth();
  const mesNacimiento = fechaNacimiento.getUTCMonth();
  const aunNoCumpleEsteAnio =
    mesReferencia < mesNacimiento ||
    (mesReferencia === mesNacimiento && fechaReferencia.getUTCDate() < fechaNacimiento.getUTCDate());
  if (aunNoCumpleEsteAnio) edadEnAnios -= 1;
  return edadEnAnios;
}

/** Plazos de la financiera que cumplen: edad actual + plazo en años ≤ edad máxima (RN-11). */
export function plazosPermitidos(
  parametros: ParametrosFinanciera,
  fechaNacimiento: Date,
  fechaCotizacion = new Date(),
): number[] {
  const edadActual = edadCumplida(fechaNacimiento, fechaCotizacion);
  if (edadActual < parametros.edadMinima) return [];
  return parametros.plazosMeses.filter(
    (plazoEnMeses) => edadActual + plazoEnMeses / MESES_POR_ANIO <= parametros.edadMaximaAlTermino,
  );
}

// ---------- Piezas del cálculo ----------

/** Prima anual del seguro de auto con derechos de póliza e IVA (RN-03). */
export function primaSeguroAnual(
  precioLista: Num | Decimal,
  porcentajeSeguroAnual: Num,
  parametros: ParametrosFinanciera,
): Decimal {
  const primaNeta = aDecimal(precioLista).mul(porcentajeSeguroAnual);
  const primaConDerechos = primaNeta.plus(parametros.derechosPoliza);
  const factorIva = aDecimal(1).plus(parametros.ivaSeguroAuto);
  return redondearACentavos(primaConDerechos.mul(factorIva));
}

/** Monto a financiar: precio − enganche + prima del año 1 si el seguro es a crédito (4.3). */
export function montoFinanciado(entrada: EntradaCotizacion, parametros: ParametrosFinanciera): Decimal {
  const precioMenosEnganche = aDecimal(entrada.precio).minus(entrada.enganche);
  if (entrada.modoSeguro === "CREDITO") {
    const primaPrimerAnio = primaSeguroAnual(entrada.precio, entrada.porcentajeSeguroAnual, parametros);
    return precioMenosEnganche.plus(primaPrimerAnio);
  }
  return precioMenosEnganche;
}

// ---------- Validación (RN-01, RN-02, RN-11, RN-13) ----------

export function validar(entrada: EntradaCotizacion, parametros: ParametrosFinanciera): ErrorValidacion[] {
  const errores: ErrorValidacion[] = [];
  const fechaCotizacion = entrada.fechaCotizacion ?? new Date();
  const edadActual = edadCumplida(entrada.fechaNacimiento, fechaCotizacion);
  const precio = aDecimal(entrada.precio);
  const enganche = aDecimal(entrada.enganche);

  // Edad mínima y máxima al terminar el crédito (RN-11)
  const edadAlTerminar = edadActual + entrada.plazoMeses / MESES_POR_ANIO;
  if (edadActual < parametros.edadMinima) {
    errores.push({
      codigo: "EDAD_MINIMA",
      mensaje: `Debes tener al menos ${parametros.edadMinima} años para cotizar.`,
    });
  } else if (edadAlTerminar > parametros.edadMaximaAlTermino) {
    errores.push({
      codigo: "EDAD_MAXIMA",
      mensaje: `Con este plazo terminarías el crédito con más de ${parametros.edadMaximaAlTermino} años. Elige un plazo menor.`,
    });
  }

  // Enganche (RN-01)
  const engancheMinimo = redondearACentavos(precio.mul(parametros.engancheMinimo));
  const porcentajeEngancheMinimo = aDecimal(parametros.engancheMinimo).mul(100).toFixed(0);
  if (enganche.gte(precio)) {
    errores.push({ codigo: "ENGANCHE_MAYOR_PRECIO", mensaje: "El enganche debe ser menor que el precio del auto." });
  } else if (enganche.lt(engancheMinimo)) {
    errores.push({
      codigo: "ENGANCHE_MINIMO",
      mensaje: `El enganche mínimo con ${parametros.nombre} es ${formatearPesos(engancheMinimo)} (${porcentajeEngancheMinimo} %).`,
    });
  }

  // Plazo (RN-02)
  if (!parametros.plazosMeses.includes(entrada.plazoMeses)) {
    errores.push({
      codigo: "PLAZO_NO_PERMITIDO",
      mensaje: `${parametros.nombre} ofrece plazos de ${parametros.plazosMeses.join(", ")} meses.`,
    });
  }

  // Monto a financiar (RN-13)
  if (enganche.lt(precio)) {
    const montoAFinanciar = montoFinanciado(entrada, parametros);
    const montoMinimo = aDecimal(parametros.montoMinimo);
    const montoMaximo = aDecimal(parametros.montoMaximo);
    if (montoAFinanciar.lt(montoMinimo)) {
      errores.push({
        codigo: "MONTO_MINIMO",
        mensaje: `El monto a financiar debe ser de al menos ${formatearPesos(montoMinimo)}.`,
      });
    } else if (montoAFinanciar.gt(montoMaximo)) {
      errores.push({
        codigo: "MONTO_MAXIMO",
        mensaje: `El monto a financiar no puede pasar de ${formatearPesos(montoMaximo)}.`,
      });
    }
  }

  return errores;
}

// ---------- CAT (4.3) ----------

/**
 * Tasa anual tal que lo recibido (monto − comisión) es igual al valor presente de los pagos sin IVA.
 * Se resuelve la tasa mensual con Newton-Raphson y se anualiza como (1 + tasa mensual)^12 − 1.
 */
export function calcularCat(
  montoFinanciadoTotal: Decimal,
  comisionSinIva: Decimal,
  tasaAnual: Num,
  plazoEnMeses: number,
): Decimal {
  const tasaMensualSinIva = aDecimal(tasaAnual).div(MESES_POR_ANIO).toNumber();
  const monto = montoFinanciadoTotal.toNumber();
  const pagoMensualSinIva = (monto * tasaMensualSinIva) / (1 - Math.pow(1 + tasaMensualSinIva, -plazoEnMeses));
  const montoRecibido = monto - comisionSinIva.toNumber();

  let tasaMensualCat = tasaMensualSinIva; // punto de partida
  for (let iteracion = 0; iteracion < 100; iteracion++) {
    let diferencia = -montoRecibido; // valor presente de los pagos − monto recibido
    let derivada = 0;
    for (let mes = 1; mes <= plazoEnMeses; mes++) {
      diferencia += pagoMensualSinIva / Math.pow(1 + tasaMensualCat, mes);
      derivada += (-mes * pagoMensualSinIva) / Math.pow(1 + tasaMensualCat, mes + 1);
    }
    const ajuste = diferencia / derivada;
    tasaMensualCat -= ajuste;
    if (Math.abs(ajuste) < 1e-12) break;
  }

  const catAnual = Math.pow(1 + tasaMensualCat, MESES_POR_ANIO) - 1;
  return aDecimal(catAnual).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
}

// ---------- Cotización completa ----------

/**
 * Calcula resumen y tabla de amortización. Lanza un error si la entrada no pasa `validar`.
 * Reglas de redondeo: cada concepto mensual se redondea a centavos; el último mes liquida
 * el saldo exacto, y el último cargo de cada año de renovación completa la prima.
 */
export function cotizar(entrada: EntradaCotizacion, parametros: ParametrosFinanciera): ResultadoCotizacion {
  const errores = validar(entrada, parametros);
  if (errores.length > 0) {
    throw new Error(errores.map((error) => error.mensaje).join(" "));
  }

  const plazoEnMeses = entrada.plazoMeses;
  const precio = aDecimal(entrada.precio);
  const enganche = aDecimal(entrada.enganche);
  const seguroACredito = entrada.modoSeguro === "CREDITO";

  // Montos iniciales
  const primaAnualSeguroAuto = primaSeguroAnual(precio, entrada.porcentajeSeguroAnual, parametros);
  const comisionSinIva = redondearACentavos(precio.minus(enganche).mul(parametros.comisionApertura));
  const comisionConIva = redondearACentavos(comisionSinIva.mul(aDecimal(1).plus(parametros.ivaComision)));
  const montoAFinanciar = montoFinanciado(entrada, parametros);

  // Pago fijo con IVA de intereses: tasa = r/12 × (1 + IVA); pago = monto × tasa / (1 − (1 + tasa)^−n)
  const tasaMensual = aDecimal(parametros.tasaAnual).div(MESES_POR_ANIO);
  const tasaMensualConIva = tasaMensual.mul(aDecimal(1).plus(parametros.ivaIntereses));
  const factorDescuento = aDecimal(1).minus(aDecimal(1).plus(tasaMensualConIva).pow(-plazoEnMeses));
  const pagoFijoCredito = redondearACentavos(montoAFinanciar.mul(tasaMensualConIva).div(factorDescuento));

  const cargoMensualRenovacion = redondearACentavos(primaAnualSeguroAuto.div(MESES_POR_ANIO));

  // Tabla de amortización mes a mes
  const tablaAmortizacion: FilaAmortizacion[] = [];
  let saldoPendiente = montoAFinanciar;
  let sumaPagosTotales = aDecimal(0);
  let sumaSeguroVida = aDecimal(0);
  let sumaRenovaciones = aDecimal(0);
  let pagoTotalMes1 = aDecimal(0);
  let pagoTotalMes13: Decimal | null = null;

  for (let numeroMes = 1; numeroMes <= plazoEnMeses; numeroMes++) {
    const esUltimoMes = numeroMes === plazoEnMeses;
    const interesDelMes = redondearACentavos(saldoPendiente.mul(tasaMensual));
    const ivaDelInteres = redondearACentavos(interesDelMes.mul(parametros.ivaIntereses));
    // el último mes liquida el saldo exacto para cerrar en $0.00
    const abonoACapital = esUltimoMes ? saldoPendiente : pagoFijoCredito.minus(interesDelMes).minus(ivaDelInteres);
    const pagoDelCredito = abonoACapital.plus(interesDelMes).plus(ivaDelInteres);
    const seguroVidaDelMes = redondearACentavos(
      saldoPendiente.mul(parametros.seguroVidaAlMillar).div(PESOS_POR_MILLAR),
    );

    // Renovación del seguro de auto: desde el mes 13, solo si el seguro es a crédito (RN-04)
    let renovacionDelMes = aDecimal(0);
    if (seguroACredito && numeroMes > MESES_POR_ANIO) {
      const mesDentroDelAnio = ((numeroMes - 1) % MESES_POR_ANIO) + 1;
      const esUltimoCargoDelAnio = mesDentroDelAnio === MESES_POR_ANIO;
      // el último cargo completa la prima para que los 12 sumen exactamente
      renovacionDelMes = esUltimoCargoDelAnio
        ? primaAnualSeguroAuto.minus(cargoMensualRenovacion.mul(MESES_POR_ANIO - 1))
        : cargoMensualRenovacion;
    }

    const pagoTotalDelMes = pagoDelCredito.plus(seguroVidaDelMes).plus(renovacionDelMes);
    const saldoAlCierre = saldoPendiente.minus(abonoACapital);

    tablaAmortizacion.push({
      mes: numeroMes,
      saldoInicial: montoComoTexto(saldoPendiente),
      capital: montoComoTexto(abonoACapital),
      interes: montoComoTexto(interesDelMes),
      ivaInteres: montoComoTexto(ivaDelInteres),
      seguroVida: montoComoTexto(seguroVidaDelMes),
      renovacionSeguro: montoComoTexto(renovacionDelMes),
      pagoTotal: montoComoTexto(pagoTotalDelMes),
      saldoFinal: montoComoTexto(saldoAlCierre),
    });

    if (numeroMes === 1) pagoTotalMes1 = pagoTotalDelMes;
    if (numeroMes === 13) pagoTotalMes13 = pagoTotalDelMes;
    sumaPagosTotales = sumaPagosTotales.plus(pagoTotalDelMes);
    sumaSeguroVida = sumaSeguroVida.plus(seguroVidaDelMes);
    sumaRenovaciones = sumaRenovaciones.plus(renovacionDelMes);
    saldoPendiente = saldoAlCierre;
  }

  // Totales
  const aniosDelPlazo = Math.ceil(plazoEnMeses / MESES_POR_ANIO);
  const renovacionesDeContado = seguroACredito ? aDecimal(0) : primaAnualSeguroAuto.mul(aniosDelPlazo - 1);
  const primaPagadaAlInicio = seguroACredito ? aDecimal(0) : primaAnualSeguroAuto;
  const desembolsoInicial = enganche.plus(comisionConIva).plus(primaPagadaAlInicio);
  const totalAPagar = desembolsoInicial.plus(sumaPagosTotales);
  const cat = calcularCat(montoAFinanciar, comisionSinIva, parametros.tasaAnual, plazoEnMeses);

  return {
    resumen: {
      precio: montoComoTexto(precio),
      enganche: montoComoTexto(enganche),
      porcentajeEnganche: enganche.div(precio).toDecimalPlaces(4).toFixed(4),
      primaSeguroAnual: montoComoTexto(primaAnualSeguroAuto),
      comisionSinIva: montoComoTexto(comisionSinIva),
      comisionConIva: montoComoTexto(comisionConIva),
      montoFinanciado: montoComoTexto(montoAFinanciar),
      tasaAnual: aDecimal(parametros.tasaAnual).toFixed(4),
      pagoCredito: montoComoTexto(pagoFijoCredito),
      pagoMes1: montoComoTexto(pagoTotalMes1),
      pagoMes13: pagoTotalMes13 ? montoComoTexto(pagoTotalMes13) : null,
      desembolsoInicial: montoComoTexto(desembolsoInicial),
      totalPagar: montoComoTexto(totalAPagar),
      totalSeguroVida: montoComoTexto(sumaSeguroVida),
      totalRenovacionesEnTabla: montoComoTexto(sumaRenovaciones),
      renovacionesDeContado: montoComoTexto(renovacionesDeContado),
      cat: cat.toFixed(4),
    },
    tabla: tablaAmortizacion,
  };
}