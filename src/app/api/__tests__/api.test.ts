import { beforeEach, describe, expect, it, vi } from "vitest";

// ---------- Simulaciones: base de datos y captcha ----------
const db = vi.hoisted(() => ({
  financiera: { aggregate: vi.fn() },
  lead: { findMany: vi.fn(), create: vi.fn(), update: vi.fn(), findUnique: vi.fn() },
  registroContacto: { create: vi.fn(), findUnique: vi.fn() },
  auto: { findMany: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/generated/prisma/client", () => ({}));
const captcha = vi.hoisted(() => ({ ok: true }));
vi.mock("@/lib/turnstile", () => ({ verificarTurnstile: vi.fn(async () => captcha.ok) }));
const galletas = vi.hoisted(() => ({ valor: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (galletas.valor ? { value: galletas.valor } : undefined) }),
}));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  connection: async () => {},
}));

import { POST as postLead } from "../leads/route";
import { GET as getSesion } from "../sesion/route";
import { GET as getCatalogo } from "../catalogo/route";
import { reiniciarLimiteEnMemoria } from "@/lib/limite";
import { COOKIE_SESION, crearTokenSesion, leerTokenSesion } from "@/lib/sesion";

const valido = {
  nombre: "Juan",
  apellidos: "Pérez López",
  fechaNacimiento: "1990-05-10",
  celular: "55 1234 5678",
  correo: "Juan@Correo.com ",
  estado: "Jalisco",
  aceptaAviso: true,
  aceptaPromociones: false,
  turnstileToken: "tok",
};

const peticion = (cuerpo: unknown, ip = "1.1.1.1") =>
  new Request("http://localhost/api/leads", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(cuerpo),
  });

function cookieDe(res: Response) {
  const c = res.headers.get("set-cookie") ?? "";
  return c.match(new RegExp(`${COOKIE_SESION}=([^;]+)`))?.[1];
}

beforeEach(() => {
  vi.clearAllMocks();
  reiniciarLimiteEnMemoria();
  captcha.ok = true;
  galletas.valor = undefined;
  db.financiera.aggregate.mockResolvedValue({ _min: { edadMinima: 18 } });
  db.lead.findMany.mockResolvedValue([]);
  db.lead.create.mockResolvedValue({ id: "lead-nuevo" });
  db.lead.update.mockResolvedValue({});
  db.registroContacto.create.mockImplementation(async ({ data }: { data: { leadId: string } }) => ({
    id: "reg-nuevo",
    leadId: data.leadId,
  }));
  db.$transaction.mockImplementation(async (fn: (tx: typeof db) => unknown) => fn(db));
});

describe("POST /api/leads", () => {
  it("crea el lead, normaliza celular y correo, y abre la sesión", async () => {
    const res = await postLead(peticion(valido));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, nombre: "Juan", existente: false });
    const data = db.lead.create.mock.calls[0][0].data;
    expect(data.celular).toBe("5512345678");
    expect(data.correo).toBe("juan@correo.com");
    expect(data.avisoIp).toBe("1.1.1.1");
    expect(db.registroContacto.create.mock.calls[0][0].data.leadId).toBe("lead-nuevo");
    expect(leerTokenSesion(cookieDe(res))).toEqual({ leadId: "lead-nuevo", registroId: "reg-nuevo" });
  });

  it("devuelve errores por campo", async () => {
    const res = await postLead(peticion({ ...valido, celular: "123", correo: "x", aceptaAviso: false }));
    expect(res.status).toBe(400);
    const { errores } = await res.json();
    expect(errores.celular).toMatch(/10 dígitos/);
    expect(errores.correo).toMatch(/correo válido/);
    expect(errores.aceptaAviso).toMatch(/aviso de privacidad/);
    expect(db.lead.create).not.toHaveBeenCalled();
  });

  it("rechaza menores de 18 años", async () => {
    const res = await postLead(peticion({ ...valido, fechaNacimiento: "2015-01-01" }));
    expect(res.status).toBe(400);
    expect((await res.json()).errores.fechaNacimiento).toMatch(/18 años/);
  });

  it("rechaza si el captcha falla", async () => {
    captcha.ok = false;
    const res = await postLead(peticion(valido));
    expect(res.status).toBe(403);
    expect(db.lead.create).not.toHaveBeenCalled();
  });

  it("permite 5 leads por hora por IP y bloquea el sexto", async () => {
    for (let i = 0; i < 5; i++) expect((await postLead(peticion(valido, "9.9.9.9"))).status).toBe(200);
    expect((await postLead(peticion(valido, "9.9.9.9"))).status).toBe(429);
    expect((await postLead(peticion(valido, "8.8.8.8"))).status).toBe(200);
  });

  it("si el celular ya existe, agrega un registro al lead sin sobrescribir sus datos (RF-18)", async () => {
    db.lead.findMany.mockResolvedValue([{ id: "lead-a", celular: "5512345678" }]);
    const res = await postLead(peticion(valido));
    expect(await res.json()).toMatchObject({ existente: true });
    expect(db.lead.create).not.toHaveBeenCalled();
    expect(db.lead.update).not.toHaveBeenCalled();
    const data = db.registroContacto.create.mock.calls[0][0].data;
    expect(data.leadId).toBe("lead-a");
    expect(data.correo).toBe("juan@correo.com");
    expect(leerTokenSesion(cookieDe(res))).toEqual({ leadId: "lead-a", registroId: "reg-nuevo" });
  });

  it("si celular y correo son de leads distintos, se une al lead del celular", async () => {
    db.lead.findMany.mockResolvedValue([
      { id: "lead-b", celular: "5599999999" },
      { id: "lead-a", celular: "5512345678" },
    ]);
    await postLead(peticion(valido));
    expect(db.registroContacto.create.mock.calls[0][0].data.leadId).toBe("lead-a");
    expect(db.lead.update).not.toHaveBeenCalled();
  });
});

describe("Sesión (RF-17)", () => {
  it("detecta firmas alteradas y sesiones vencidas", () => {
    const token = crearTokenSesion({ leadId: "lead-1", registroId: "reg-1" });
    expect(leerTokenSesion(token)).toEqual({ leadId: "lead-1", registroId: "reg-1" });
    expect(leerTokenSesion(token.slice(0, -2) + "xx")).toBeNull();
    const viejo = crearTokenSesion({ leadId: "lead-1", registroId: "reg-1" }, Date.now() - 25 * 60 * 60 * 1000);
    expect(leerTokenSesion(viejo)).toBeNull();
  });

  it("GET /api/sesion sin cookie", async () => {
    expect(await (await getSesion()).json()).toEqual({ activa: false });
  });

  it("GET /api/sesion con cookie válida responde y la renueva", async () => {
    galletas.valor = crearTokenSesion({ leadId: "lead-1", registroId: "reg-1" });
    db.registroContacto.findUnique.mockResolvedValue({
      leadId: "lead-1",
      nombre: "Juan",
      fechaNacimiento: new Date("1990-05-10T00:00:00Z"),
    });
    const res = await getSesion();
    expect(await res.json()).toEqual({ activa: true, nombre: "Juan", fechaNacimiento: "1990-05-10" });
    expect(cookieDe(res)).toBeTruthy();
  });

  it("GET /api/sesion rechaza un registro que no es del lead de la sesión", async () => {
    galletas.valor = crearTokenSesion({ leadId: "lead-1", registroId: "reg-ajeno" });
    db.registroContacto.findUnique.mockResolvedValue({ leadId: "lead-2", nombre: "Ana", fechaNacimiento: new Date() });
    expect(await (await getSesion()).json()).toEqual({ activa: false });
  });
});

describe("GET /api/catalogo", () => {
  it("agrupa por marca y modelo, solo autos activos", async () => {
    const dec = (v: string) => ({ toFixed: (n: number) => Number(v).toFixed(n) });
    const tipo = { nombre: "Sedán compacto", porcentajeSeguroAnual: dec("0.045") };
    db.auto.findMany.mockResolvedValue([
      { id: "a1", marca: "Nissan", modelo: "Versa", version: "Advance", anioModelo: 2026, precioLista: dec("350000"), imagenUrl: null, tipoVehiculo: tipo },
      { id: "a2", marca: "Nissan", modelo: "Versa", version: "Exclusive", anioModelo: 2026, precioLista: dec("399900"), imagenUrl: null, tipoVehiculo: tipo },
      { id: "a3", marca: "Nissan", modelo: "March", version: "Sense", anioModelo: 2026, precioLista: dec("280000"), imagenUrl: null, tipoVehiculo: tipo },
    ]);
    const { marcas } = await (await getCatalogo()).json();
    expect(db.auto.findMany.mock.calls[0][0].where).toEqual({ activo: true });
    expect(marcas).toHaveLength(1);
    expect(marcas[0].modelos.map((m: { modelo: string }) => m.modelo)).toEqual(["Versa", "March"]);
    expect(marcas[0].modelos[0].versiones[0]).toMatchObject({ id: "a1", precioLista: "350000.00", porcentajeSeguroAnual: "0.0450" });
  });
});
