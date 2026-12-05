import { describe, expect, it } from "vitest";
import Decimal from "decimal.js";
import { cotizar, edadCumplida, plazosPermitidos, primaSeguroAnual, validar } from "./motor";
import type { EntradaCotizacion, ParametrosFinanciera } from "./tipos";

// Parámetros de la sección 4.1 del ERS (los mismos del seed)
const comunes = {
  ivaIntereses: "0.16",
  ivaComision: "0.16",
  derechosPoliza: "600",
  ivaSeguroAuto: "0.16",
  montoMinimo: "50000",
  montoMaximo: "1500000",
  edadMinima: 18,
  edadMaximaAlTermino: 70,
};
const CASA: ParametrosFinanciera = {
  ...comunes,
  clave: "CASA",
  nombre: "AlejoCredi",
  tasaAnual: "0.149",
  comisionApertura: "0.02",
  engancheMinimo: "0.10",
  plazosMeses: [12, 24, 36, 48, 60],
  seguroVidaAlMillar: "0.60",
};
const BBVA: ParametrosFinanciera = {
  ...comunes,
  clave: "BBVA",
  nombre: "BBVA",
  tasaAnual: "0.189",
  comisionApertura: "0.03",
  engancheMinimo: "0.20",
  plazosMeses: [12, 24, 36, 48],
  seguroVidaAlMillar: "0.75",
};

const HOY = new Date("2026-12-03T12:00:00Z");
const NACIDO_1990 = new Date("1990-05-10T00:00:00Z");

// Caso de validación 4.4: Sedán compacto de $350,000, 20 % de enganche, 48 meses, casa, seguro a crédito
const caso44: EntradaCotizacion = {
  precio: "350000",
  enganche: "70000",
  plazoMeses: 48,
  modoSeguro: "CREDITO",
  porcentajeSeguroAnual: "0.045",
  fechaNacimiento: NACIDO_1990,
  fechaCotizacion: HOY,
};

describe("Caso de validación 4.4", () => {
  const { resumen, tabla } = cotizar(caso44, CASA);

  it("prima, monto financiado, comisión y desembolso", () => {
    expect(resumen.primaSeguroAnual).toBe("18966.00");
    expect(resumen.montoFinanciado).toBe("298966.00");
    expect(resumen.comisionConIva).toBe("6496.00");
    expect(resumen.desembolsoInicial).toBe("76496.00");
  });

  it("pagos", () => {
    expect(resumen.pagoCredito).toBe("8670.67");
    expect(resumen.pagoMes1).toBe("8850.05");
    expect(resumen.pagoMes13).toBe("10396.51");
    expect(tabla[47].pagoTotal).toBe("10256.16");
  });

  it("totales y CAT", () => {
    expect(resumen.totalRenovacionesEnTabla).toBe("56898.00");
    expect(resumen.totalSeguroVida).toBe("4883.28");
    expect(resumen.totalPagar).toBe("554469.30");
    expect(resumen.cat).toBe("0.1716"); // se publica como 17.2 %
  });

  it("la renovación aparece solo del Mes 13 en adelante", () => {
    expect(tabla.slice(0, 12).every((f) => f.renovacionSeguro === "0.00")).toBe(true);
    expect(tabla.slice(12).every((f) => f.renovacionSeguro !== "0.00")).toBe(true);
  });
});

describe("Saldo final en cero y capital completo (todas las combinaciones)", () => {
  for (const fin of [CASA, BBVA]) {
    for (const plazo of fin.plazosMeses) {
      for (const modo of ["CONTADO", "CREDITO"] as const) {
        it(`${fin.clave} · ${plazo} meses · seguro ${modo.toLowerCase()}`, () => {
          const { resumen, tabla } = cotizar({ ...caso44, plazoMeses: plazo, modoSeguro: modo }, fin);
          expect(tabla).toHaveLength(plazo);
          expect(tabla.at(-1)!.saldoFinal).toBe("0.00");
          const capital = tabla.reduce((s, f) => s.plus(f.capital), new Decimal(0));
          expect(capital.toFixed(2)).toBe(resumen.montoFinanciado);
          // el seguro de vida baja con el saldo
          expect(new Decimal(tabla.at(-1)!.seguroVida).lt(tabla[0].seguroVida)).toBe(true);
          // cada año de renovación suma exactamente la prima
          if (modo === "CREDITO" && plazo > 12) {
            const anio2 = tabla.slice(12, 24).reduce((s, f) => s.plus(f.renovacionSeguro), new Decimal(0));
            expect(anio2.toFixed(2)).toBe(resumen.primaSeguroAnual);
          }
        });
      }
    }
  }
});

describe("Seguro de contado", () => {
  const { resumen, tabla } = cotizar({ ...caso44, modoSeguro: "CONTADO" }, CASA);
  it("la prima del año 1 va al desembolso y no se financia", () => {
    expect(resumen.montoFinanciado).toBe("280000.00");
    expect(resumen.desembolsoInicial).toBe("95462.00"); // 70,000 + 6,496 + 18,966
  });
  it("las renovaciones no aparecen en la tabla y se informan aparte", () => {
    expect(tabla.every((f) => f.renovacionSeguro === "0.00")).toBe(true);
    expect(resumen.pagoMes13).toBe(tabla[12].pagoTotal);
    expect(resumen.renovacionesDeContado).toBe("56898.00"); // 3 renovaciones
  });
});

describe("Seguro de auto por tipo (RN-03)", () => {
  it("aplica derechos de póliza e IVA", () => {
    expect(primaSeguroAnual("350000", "0.045", CASA).toFixed(2)).toBe("18966.00");
    expect(primaSeguroAnual("289900", "0.04", CASA).toFixed(2)).toBe("14147.36"); // (11,596 + 600) × 1.16
  });
});

describe("Edad (RN-11)", () => {
  it("calcula años cumplidos", () => {
    expect(edadCumplida(new Date("2008-12-04T00:00:00Z"), HOY)).toBe(17);
    expect(edadCumplida(new Date("2008-12-03T00:00:00Z"), HOY)).toBe(18);
  });
  it("rechaza menores de 18", () => {
    const e = validar({ ...caso44, fechaNacimiento: new Date("2010-01-01T00:00:00Z") }, CASA);
    expect(e.map((x) => x.codigo)).toContain("EDAD_MINIMA");
    expect(plazosPermitidos(CASA, new Date("2010-01-01T00:00:00Z"), HOY)).toEqual([]);
  });
  it("una persona de 67 años solo puede elegir hasta 36 meses", () => {
    const nacido = new Date("1959-06-01T00:00:00Z");
    expect(plazosPermitidos(CASA, nacido, HOY)).toEqual([12, 24, 36]);
    const e = validar({ ...caso44, fechaNacimiento: nacido, plazoMeses: 48 }, CASA);
    expect(e.map((x) => x.codigo)).toContain("EDAD_MAXIMA");
  });
});

describe("Validaciones de enganche, plazo y monto", () => {
  it("enganche menor al mínimo de la financiera (RN-01)", () => {
    const e = validar({ ...caso44, enganche: "50000" }, BBVA); // mínimo BBVA: 70,000
    expect(e.map((x) => x.codigo)).toEqual(["ENGANCHE_MINIMO"]);
    expect(e[0].mensaje).toContain("$70,000.00");
  });
  it("enganche igual o mayor al precio", () => {
    expect(validar({ ...caso44, enganche: "350000" }, CASA).map((x) => x.codigo)).toContain("ENGANCHE_MAYOR_PRECIO");
  });
  it("plazo que la financiera no ofrece (RN-02)", () => {
    expect(validar({ ...caso44, plazoMeses: 60 }, BBVA).map((x) => x.codigo)).toContain("PLAZO_NO_PERMITIDO");
  });
  it("monto financiado menor a $50,000 (RN-13)", () => {
    const e = validar({ ...caso44, precio: "120000", enganche: "80000", modoSeguro: "CONTADO" }, CASA);
    expect(e.map((x) => x.codigo)).toEqual(["MONTO_MINIMO"]);
  });
  it("monto financiado mayor a $1,500,000 (RN-13)", () => {
    const e = validar({ ...caso44, precio: "2000000", enganche: "200000" }, CASA);
    expect(e.map((x) => x.codigo)).toEqual(["MONTO_MAXIMO"]);
  });
  it("cotizar lanza error si la entrada no es válida", () => {
    expect(() => cotizar({ ...caso44, plazoMeses: 60 }, BBVA)).toThrow(/plazos/);
  });
});
