import { beforeEach, describe, expect, it, vi } from "vitest";
import { writeFileSync } from "node:fs";

const db = vi.hoisted(() => ({ cotizacion: { findUnique: vi.fn() } }));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/generated/prisma/client", () => ({}));
const galletas = vi.hoisted(() => ({ valor: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (galletas.valor ? { value: galletas.valor } : undefined) }),
}));

import { GET as getPdf } from "../cotizaciones/[folio]/pdf/route";
import { generarPdfCotizacion } from "@/lib/pdf/generar";
import { crearTokenSesion } from "@/lib/sesion";
import type { CopiaParametros } from "@/lib/cotizaciones";

const copiaCaso44: CopiaParametros = {
  financiera: {
    clave: "CASA", nombre: "AlejoCredi", tasaAnual: "0.1490", ivaIntereses: "0.1600", comisionApertura: "0.0200",
    ivaComision: "0.1600", engancheMinimo: "0.1000", plazosMeses: [12, 24, 36, 48, 60], seguroVidaAlMillar: "0.6000",
    derechosPoliza: "600.00", ivaSeguroAuto: "0.1600", montoMinimo: "50000.00", montoMaximo: "1500000.00",
    edadMinima: 18, edadMaximaAlTermino: 70,
  },
  vigenciaDias: 15,
  auto: {
    id: "auto-versa", marca: "Nissan", modelo: "Versa", version: "Advance CVT", anioModelo: 2026,
    tipoVehiculo: "Sedán compacto", porcentajeSeguroAnual: "0.0450", precioLista: "350000.00",
  },
  entrada: { enganche: "70000.00", plazoMeses: 48, modoSeguro: "CREDITO", fechaNacimiento: "1990-05-10", fechaCotizacion: "2026-12-04T18:00:00.000Z" },
};

const cotizacionGuardada = {
  folio: "COT-2026-000001",
  leadId: "lead-1",
  registroContactoId: "reg-1",
  tokenAcceso: "token-secreto-1",
  creadoEn: new Date("2026-12-04T18:00:00Z"),
  vigenteHasta: new Date("2026-12-19T18:00:00Z"),
  autoDescripcion: "Nissan Versa Advance CVT 2026",
  tipoVehiculo: "Sedán compacto",
  plazoMeses: 48,
  modoSeguro: "CREDITO" as const,
  parametros: copiaCaso44,
  lead: { nombre: "Juan", apellidos: "Pérez López", fechaNacimiento: new Date("1990-05-10T00:00:00Z"), celular: "5512345678", correo: "juan@correo.com", estado: "Jalisco" },
  financiera: { nombre: "AlejoCredi", tipo: "CASA" as const },
};

const conToken = (t = "token-secreto-1") => new Request(`http://localhost/x?t=${t}`);
const paramsDe = (folio: string) => ({ params: Promise.resolve({ folio }) });

beforeEach(() => {
  vi.clearAllMocks();
  galletas.valor = crearTokenSesion({ leadId: "lead-1", registroId: "reg-1" });
  db.cotizacion.findUnique.mockResolvedValue(cotizacionGuardada);
});

describe("GET /api/cotizaciones/[folio]/pdf", () => {
  it("descarga el PDF con el nombre Cotizacion_<folio>.pdf (RP-10)", async () => {
    const res = await getPdf(conToken(), paramsDe("COT-2026-000001"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="Cotizacion_COT-2026-000001.pdf"');
    const bytes = Buffer.from(await res.arrayBuffer());
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  }, 30000);

  it("sin sesión responde 401", async () => {
    galletas.valor = undefined;
    expect((await getPdf(new Request("http://localhost"), paramsDe("COT-2026-000001"))).status).toBe(401);
  });

  it("no entrega el PDF de otro lead (RF-16, RS-05)", async () => {
    db.cotizacion.findUnique.mockResolvedValue({ ...cotizacionGuardada, leadId: "otro" });
    expect((await getPdf(conToken(), paramsDe("COT-2026-000001"))).status).toBe(404);
  });

  it("no lo entrega sin el código ?t= ni a otra sesión del mismo lead", async () => {
    expect((await getPdf(new Request("http://localhost/x"), paramsDe("COT-2026-000001"))).status).toBe(404);
    expect((await getPdf(conToken("otro-codigo-xxxxx"), paramsDe("COT-2026-000001"))).status).toBe(404);
    galletas.valor = crearTokenSesion({ leadId: "lead-1", registroId: "reg-atacante" });
    expect((await getPdf(conToken(), paramsDe("COT-2026-000001"))).status).toBe(404);
  });


  it("genera también la versión de BBVA con seguro de contado", async () => {
    const pdf = await generarPdfCotizacion({
      ...cotizacionGuardada,
      modoSeguro: "CONTADO",
      financiera: { nombre: "BBVA", tipo: "EXTERNA" },
      parametros: {
        ...copiaCaso44,
        financiera: { ...copiaCaso44.financiera, clave: "BBVA", nombre: "BBVA", tasaAnual: "0.1890", comisionApertura: "0.0300", engancheMinimo: "0.2000", plazosMeses: [12, 24, 36, 48], seguroVidaAlMillar: "0.7500" },
        entrada: { ...copiaCaso44.entrada, modoSeguro: "CONTADO" },
      },
    });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    if (process.env.GUARDAR_PDF) writeFileSync("ejemplo-bbva.pdf", pdf);
  }, 30000);

  it("guarda un ejemplo para revisarlo a mano (GUARDAR_PDF=1)", async () => {
    const pdf = await generarPdfCotizacion(cotizacionGuardada);
    if (process.env.GUARDAR_PDF) writeFileSync("ejemplo-cotizacion.pdf", pdf);
    expect(pdf.length).toBeGreaterThan(5000);
  }, 30000);
});
