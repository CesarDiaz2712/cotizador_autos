import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// ---------- Simulaciones ----------
const db = vi.hoisted(() => {
  const tx = {
    folioConsecutivo: { upsert: vi.fn() },
    cotizacion: { create: vi.fn() },
    lead: { update: vi.fn() },
  };
  return {
    tx,
    lead: { findUnique: vi.fn() },
    registroContacto: { findUnique: vi.fn() },
    auto: { findUnique: vi.fn() },
    financiera: { findUnique: vi.fn(), findMany: vi.fn() },
    cotizacion: { findUnique: vi.fn() },
    $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
});
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/generated/prisma/client", () => ({}));
const galletas = vi.hoisted(() => ({ valor: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (galletas.valor ? { value: galletas.valor } : undefined) }),
}));
const tareasDespues = vi.hoisted(() => [] as Array<() => unknown>);
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  connection: async () => {},
  after: (tarea: () => unknown) => tareasDespues.push(tarea),
}));
const correos = vi.hoisted(() => ({ enviarCorreoVentas: vi.fn(async () => {}) }));
vi.mock("@/lib/correos", () => correos);

import { POST as postCotizacion } from "../cotizaciones/route";
import { GET as getCotizacion } from "../cotizaciones/[folio]/route";
import { GET as getParametros } from "../parametros/route";
import { crearTokenSesion } from "@/lib/sesion";
import { formatearFolio } from "@/lib/folios";
import { decidirAvisoVentas } from "@/lib/notificaciones";

// ---------- Datos de prueba (los del seed) ----------
const financieraCasa = {
  id: 1, clave: "CASA", nombre: "AlejoCredi", tipo: "CASA", activa: true, vigenciaDias: 15,
  tasaAnual: "0.1490", ivaIntereses: "0.1600", comisionApertura: "0.0200", ivaComision: "0.1600",
  engancheMinimo: "0.1000", plazosMeses: [60, 12, 24, 36, 48], seguroVidaAlMillar: "0.6000",
  derechosPoliza: "600.00", ivaSeguroAuto: "0.1600", montoMinimo: "50000.00", montoMaximo: "1500000.00",
  edadMinima: 18, edadMaximaAlTermino: 70,
};
const financieraBbva = {
  ...financieraCasa, id: 2, clave: "BBVA", nombre: "BBVA", tipo: "EXTERNA",
  tasaAnual: "0.1890", comisionApertura: "0.0300", engancheMinimo: "0.2000", plazosMeses: [12, 24, 36, 48],
  seguroVidaAlMillar: "0.7500",
};
const versa = {
  id: "auto-versa", marca: "Nissan", modelo: "Versa", version: "Advance CVT", anioModelo: 2026,
  precioLista: "350000.00", activo: true,
  tipoVehiculo: { nombre: "Sedán compacto", porcentajeSeguroAnual: "0.0450" },
};
const leadJuan = {
  id: "lead-1",
  ultimaActividadEn: new Date("2026-12-04T10:00:00Z"),
  _count: { cotizaciones: 0 },
};
const registroJuan = { id: "reg-1", leadId: "lead-1", fechaNacimiento: new Date("1990-05-10T00:00:00Z") };
const TOKEN = "3f6c2b1e-9a7d-4c55-8e21-0b9f4d7a6c13";
const solicitudCaso44 = { autoId: "auto-versa", financieraClave: "CASA", enganche: 70000, plazoMeses: 48, modoSeguro: "CREDITO" };

const peticion = (cuerpo: unknown) =>
  new Request("http://localhost/api/cotizaciones", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
const conToken = (t: string) => new Request(`http://localhost/x?t=${encodeURIComponent(t)}`);
const paramsDe = (folio: string) => ({ params: Promise.resolve({ folio }) });

beforeEach(() => {
  vi.clearAllMocks();
  tareasDespues.length = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-04T18:00:00Z"));
  galletas.valor = crearTokenSesion({ leadId: "lead-1", registroId: "reg-1" });
  db.lead.findUnique.mockResolvedValue(leadJuan);
  db.registroContacto.findUnique.mockResolvedValue(registroJuan);
  db.auto.findUnique.mockResolvedValue(versa);
  db.financiera.findUnique.mockImplementation(async ({ where }: { where: { clave: string } }) =>
    where.clave === "CASA" ? financieraCasa : where.clave === "BBVA" ? financieraBbva : null,
  );
  db.tx.folioConsecutivo.upsert.mockResolvedValue({ ultimo: 1 });
  db.tx.cotizacion.create.mockImplementation(async ({ data }: { data: { folio: string } }) => ({
    id: "cot-1",
    folio: data.folio,
    tokenAcceso: TOKEN,
  }));
  db.tx.lead.update.mockResolvedValue({});
});
afterAll(() => vi.useRealTimers());

describe("POST /api/cotizaciones", () => {
  it("rechaza una sesión cuyo registro no pertenece al lead", async () => {
    db.registroContacto.findUnique.mockResolvedValue({ ...registroJuan, leadId: "lead-2" });
    expect((await postCotizacion(peticion(solicitudCaso44))).status).toBe(401);
  });

  it("sin sesión responde 401", async () => {
    galletas.valor = undefined;
    expect((await postCotizacion(peticion(solicitudCaso44))).status).toBe(401);
  });

  it("valida el formato de la solicitud", async () => {
    const res = await postCotizacion(peticion({ autoId: "", modoSeguro: "OTRO" }));
    expect(res.status).toBe(400);
    const { errores } = await res.json();
    expect(errores.autoId).toBeTruthy();
    expect(errores.modoSeguro).toBeTruthy();
  });

  it("rechaza autos inactivos", async () => {
    db.auto.findUnique.mockResolvedValue({ ...versa, activo: false });
    const res = await postCotizacion(peticion(solicitudCaso44));
    expect((await res.json()).errores.autoId).toMatch(/ya no está disponible/);
  });

  it("aplica las reglas de negocio con los parámetros de la base de datos", async () => {
    const res = await postCotizacion(peticion({ ...solicitudCaso44, financieraClave: "BBVA", plazoMeses: 60, enganche: 50000 }));
    expect(res.status).toBe(400);
    const codigos = (await res.json()).erroresNegocio.map((e: { codigo: string }) => e.codigo);
    expect(codigos).toEqual(expect.arrayContaining(["ENGANCHE_MINIMO", "PLAZO_NO_PERMITIDO"]));
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("calcula el caso 4.4, asigna folio y guarda la copia de parámetros", async () => {
    const res = await postCotizacion(peticion(solicitudCaso44));
    expect(res.status).toBe(200);
    const cuerpo = await res.json();
    expect(cuerpo.folio).toBe("COT-2026-000001");
    expect(cuerpo.resumen.pagoMes1).toBe("8850.05");
    expect(cuerpo.resumen.totalPagar).toBe("554469.30");
    expect(cuerpo.tabla).toHaveLength(48);
    expect(cuerpo.avisoVentas).toBe("LEAD_NUEVO");
    expect(cuerpo.vigenteHasta).toBe("2026-12-19T18:00:00.000Z");

    const guardado = db.tx.cotizacion.create.mock.calls[0][0].data;
    expect(guardado.leadId).toBe("lead-1");
    expect(guardado.registroContactoId).toBe("reg-1");
    expect(cuerpo.tokenAcceso).toBe(TOKEN);
    expect(guardado.autoDescripcion).toBe("Nissan Versa Advance CVT 2026");
    expect(guardado.parametros.financiera.tasaAnual).toBe("0.1490");
    expect(guardado.parametros.financiera.plazosMeses).toEqual([12, 24, 36, 48, 60]);
    expect(guardado.parametros.auto.precioLista).toBe("350000.00");
    expect(db.tx.lead.update.mock.calls[0][0].data.ultimaActividadEn).toEqual(new Date("2026-12-04T18:00:00Z"));

    // el correo a ventas se envía después de responder (RF-06)
    expect(correos.enviarCorreoVentas).not.toHaveBeenCalled();
    await Promise.all(tareasDespues.map((tarea) => tarea()));
    expect(correos.enviarCorreoVentas).toHaveBeenCalledWith("LEAD_NUEVO", "cot-1");
  });

  it("no manda correo si el lead recotiza dentro de los 7 días (RF-18)", async () => {
    db.lead.findUnique.mockResolvedValue({ ...leadJuan, _count: { cotizaciones: 3 } });
    const cuerpo = await (await postCotizacion(peticion(solicitudCaso44))).json();
    expect(cuerpo.avisoVentas).toBeNull();
    expect(tareasDespues).toHaveLength(0);
  });

  it("el precio sale del catálogo aunque el navegador mande otro", async () => {
    const res = await postCotizacion(peticion({ ...solicitudCaso44, precio: 1 }));
    expect((await res.json()).resumen.precio).toBe("350000.00");
  });
});

describe("GET /api/cotizaciones/[folio]", () => {
  it("devuelve la misma cotización reconstruida desde la copia de parámetros (RNF-11)", async () => {
    const original = await (await postCotizacion(peticion(solicitudCaso44))).json();
    const guardado = db.tx.cotizacion.create.mock.calls[0][0].data;
    db.cotizacion.findUnique.mockResolvedValue({
      ...guardado,
      tokenAcceso: TOKEN,
      creadoEn: new Date(),
      contactoSolicitadoEn: null,
      financiera: { nombre: "AlejoCredi" },
    });
    // aunque las tasas cambien después, la cotización guardada no cambia
    db.financiera.findUnique.mockResolvedValue({ ...financieraCasa, tasaAnual: "0.2500" });

    const res = await getCotizacion(conToken(TOKEN), paramsDe("COT-2026-000001"));
    const cuerpo = await res.json();
    expect(cuerpo.resumen).toEqual(original.resumen);
    expect(cuerpo.tabla).toEqual(original.tabla);
  });

  const protegida = { leadId: "lead-1", registroContactoId: "reg-1", tokenAcceso: TOKEN };

  it("no muestra cotizaciones de otro lead (RS-05)", async () => {
    db.cotizacion.findUnique.mockResolvedValue({ ...protegida, leadId: "otro-lead", registroContactoId: "reg-x" });
    expect((await getCotizacion(conToken(TOKEN), paramsDe("COT-2026-000001"))).status).toBe(404);
  });

  it("no la muestra sin el código ?t= o con uno incorrecto", async () => {
    db.cotizacion.findUnique.mockResolvedValue(protegida);
    expect((await getCotizacion(new Request("http://localhost/x"), paramsDe("COT-2026-000001"))).status).toBe(404);
    expect((await getCotizacion(conToken("adivinado"), paramsDe("COT-2026-000001"))).status).toBe(404);
  });

  it("ataque: alguien captura el celular de Juan (mismo lead) pero no ve sus cotizaciones (RS-05)", async () => {
    // El atacante obtiene una sesión válida del MISMO lead, pero con su propio registro
    galletas.valor = crearTokenSesion({ leadId: "lead-1", registroId: "reg-atacante" });
    db.cotizacion.findUnique.mockResolvedValue(protegida);
    // ni siquiera con el código correcto: la cotización se creó en otra sesión
    expect((await getCotizacion(conToken(TOKEN), paramsDe("COT-2026-000001"))).status).toBe(404);
  });

  it("sin sesión responde 401", async () => {
    galletas.valor = undefined;
    expect((await getCotizacion(new Request("http://localhost"), paramsDe("X"))).status).toBe(401);
  });
});

describe("GET /api/parametros", () => {
  it("devuelve las financieras activas listas para el motor", async () => {
    db.financiera.findMany.mockResolvedValue([financieraCasa, financieraBbva]);
    const { financieras } = await (await getParametros()).json();
    expect(db.financiera.findMany.mock.calls[0][0].where).toEqual({ activa: true });
    expect(financieras[0]).toMatchObject({ clave: "CASA", tipo: "CASA", vigenciaDias: 15, plazosMeses: [12, 24, 36, 48, 60] });
    expect(financieras[1].clave).toBe("BBVA");
  });
});

describe("Folio y aviso a ventas", () => {
  it("formato COT-AAAA-NNNNNN", () => {
    expect(formatearFolio(2026, 1)).toBe("COT-2026-000001");
    expect(formatearFolio(2027, 123456)).toBe("COT-2027-123456");
  });
  it("decide el tipo de correo (RF-06, RF-18)", () => {
    const ahora = new Date("2026-12-20T00:00:00Z");
    expect(decidirAvisoVentas(0, ahora, ahora)).toBe("LEAD_NUEVO");
    expect(decidirAvisoVentas(2, new Date("2026-12-18T00:00:00Z"), ahora)).toBeNull();
    expect(decidirAvisoVentas(2, new Date("2026-12-10T00:00:00Z"), ahora)).toBe("LEAD_REACTIVADO");
  });
});
