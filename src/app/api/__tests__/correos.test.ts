import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  cotizacion: { findUnique: vi.fn(), updateMany: vi.fn() },
  envioCorreo: { create: vi.fn() },
  lead: { update: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/generated/prisma/client", () => ({}));
vi.mock("@/lib/pdf/generar", () => ({ generarPdfCotizacion: vi.fn(async () => Buffer.from("%PDF-prueba")) }));
const resend = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: resend.send };
  },
}));
const galletas = vi.hoisted(() => ({ valor: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (galletas.valor ? { value: galletas.valor } : undefined) }),
}));
const tareasDespues = vi.hoisted(() => [] as Array<() => unknown>);
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (tarea: () => unknown) => tareasDespues.push(tarea),
}));

import { armarCorreo, enviarCorreoVentas } from "@/lib/correos";
import { POST as postContacto } from "../cotizaciones/[folio]/contacto/route";
import { crearTokenSesion } from "@/lib/sesion";

const cotizacion = {
  id: "cot-1",
  folio: "COT-2026-000001",
  leadId: "lead-1",
  registroContactoId: "reg-1",
  tokenAcceso: "token-secreto-1",
  creadoEn: new Date("2026-12-04T18:00:00Z"),
  autoDescripcion: "Nissan Versa Advance CVT 2026",
  plazoMeses: 48,
  enganche: "70000.00",
  pagoMes1: "8850.05",
  totalPagar: "554469.30",
  lead: {
    nombre: "Juan", apellidos: "Pérez López", celular: "5512345678", correo: "juan@correo.com", estado: "Jalisco",
    utmSource: "facebook", utmMedium: "cpc", utmCampaign: null,
  },
  registroContacto: null as null | Record<string, unknown>,
  financiera: { nombre: "AlejoCredi", tipo: "CASA" },
};
const contacto = (t = "token-secreto-1") => new Request(`http://localhost/x?t=${t}`, { method: "POST" });
const variables = { RESEND_API_KEY: "re_prueba", CORREO_REMITENTE: "onboarding@resend.dev", CORREO_BUZON_VENTAS: "ventas@alejocredi.com" };
const paramsDe = (folio: string) => ({ params: Promise.resolve({ folio }) });

beforeEach(() => {
  vi.clearAllMocks();
  tareasDespues.length = 0;
  Object.assign(process.env, variables);
  galletas.valor = crearTokenSesion({ leadId: "lead-1", registroId: "reg-1" });
  db.cotizacion.findUnique.mockResolvedValue(cotizacion);
  db.cotizacion.updateMany.mockResolvedValue({ count: 1 });
  db.envioCorreo.create.mockResolvedValue({});
  db.lead.update.mockResolvedValue({});
  resend.send.mockResolvedValue({ data: { id: "email-123" }, error: null });
});
afterEach(() => {
  for (const clave of Object.keys(variables)) delete process.env[clave];
});

describe("armarCorreo", () => {
  it("arma asunto y contenido, y escapa HTML", () => {
    const { asunto, html } = armarCorreo({
      tipo: "SOLICITA_CONTACTO", folio: "COT-2026-000001", nombreCompleto: "Juan <script>", celular: "5512345678",
      correo: "juan@correo.com", estado: "Jalisco", origen: "Directo", auto: "Nissan Versa", financiera: "AlejoCredi",
      plazoMeses: 48, enganche: "70000", pagoMes1: "8850.05", totalPagar: "554469.30", creadaEn: new Date("2026-12-04T18:00:00Z"),
    });
    expect(asunto).toBe("Solicita contacto · Juan <script> · COT-2026-000001");
    expect(html).toContain("Juan &lt;script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain("El prospecto pidió que lo contacten");
    expect(html).toContain("$8,850.05");
  });
});

describe("enviarCorreoVentas", () => {
  it("envía al buzón con el PDF adjunto y lo registra como ENVIADO", async () => {
    await enviarCorreoVentas("LEAD_NUEVO", "cot-1");
    const [correo, opciones] = resend.send.mock.calls[0];
    expect(correo.to).toBe("ventas@alejocredi.com");
    expect(correo.replyTo).toBe("juan@correo.com");
    expect(correo.subject).toBe("Lead nuevo · Juan Pérez López · COT-2026-000001");
    expect(correo.html).toContain("facebook / cpc");
    expect(correo.attachments[0].filename).toBe("Cotizacion_COT-2026-000001.pdf");
    expect(opciones.idempotencyKey).toBe("LEAD_NUEVO-cot-1");
    expect(db.envioCorreo.create.mock.calls[0][0].data).toMatchObject({ resultado: "ENVIADO", proveedorId: "email-123", tipo: "LEAD_NUEVO" });
    expect(db.lead.update).toHaveBeenCalled();
  });

  it("si Resend responde con error, lo registra como FALLIDO sin lanzar", async () => {
    resend.send.mockResolvedValue({ data: null, error: { message: "dominio no verificado" } });
    await expect(enviarCorreoVentas("LEAD_NUEVO", "cot-1")).resolves.toBeUndefined();
    expect(db.envioCorreo.create.mock.calls[0][0].data).toMatchObject({ resultado: "FALLIDO", error: "dominio no verificado" });
    expect(db.lead.update).not.toHaveBeenCalled();
  });

  it("usa los datos capturados en el registro de esa cotización (RF-18)", async () => {
    db.cotizacion.findUnique.mockResolvedValue({
      ...cotizacion,
      registroContacto: {
        nombre: "Juan", apellidos: "Pérez López", celular: "5512345678", correo: "juan.nuevo@correo.com",
        estado: "Colima", utmSource: null, utmMedium: null, utmCampaign: null,
      },
    });
    await enviarCorreoVentas("LEAD_NUEVO", "cot-1");
    const correo = resend.send.mock.calls[0][0];
    expect(correo.replyTo).toBe("juan.nuevo@correo.com");
    expect(correo.html).toContain("Colima");
    expect(correo.html).toContain("Directo");
  });

  it("sin variables de Resend no envía y registra FALLIDO", async () => {
    delete process.env.RESEND_API_KEY;
    await enviarCorreoVentas("LEAD_NUEVO", "cot-1");
    expect(resend.send).not.toHaveBeenCalled();
    expect(db.envioCorreo.create.mock.calls[0][0].data.resultado).toBe("FALLIDO");
  });
});

describe("POST /api/cotizaciones/[folio]/contacto (RF-19)", () => {
  it("registra la solicitud y manda el correo prioritario", async () => {
    const res = await postContacto(contacto(), paramsDe("COT-2026-000001"));
    expect(res.status).toBe(200);
    expect(db.cotizacion.updateMany.mock.calls[0][0].where).toEqual({ id: "cot-1", contactoSolicitadoEn: null });
    await Promise.all(tareasDespues.map((tarea) => tarea()));
    expect(resend.send.mock.calls[0][0].subject).toMatch(/^Solicita contacto/);
  });

  it("un segundo clic no manda otro correo", async () => {
    db.cotizacion.updateMany.mockResolvedValue({ count: 0 });
    const res = await postContacto(contacto(), paramsDe("COT-2026-000001"));
    expect(res.status).toBe(409);
    expect(tareasDespues).toHaveLength(0);
  });

  it("solo el dueño del folio", async () => {
    db.cotizacion.findUnique.mockResolvedValue({ ...cotizacion, leadId: "otro" });
    expect((await postContacto(contacto(), paramsDe("COT-2026-000001"))).status).toBe(404);
    galletas.valor = undefined;
    expect((await postContacto(contacto(), paramsDe("COT-2026-000001"))).status).toBe(401);
  });

  it("sin el código ?t= o desde otra sesión del mismo lead responde 404", async () => {
    expect((await postContacto(new Request("http://localhost/x", { method: "POST" }), paramsDe("COT-2026-000001"))).status).toBe(404);
    galletas.valor = crearTokenSesion({ leadId: "lead-1", registroId: "reg-atacante" });
    expect((await postContacto(contacto(), paramsDe("COT-2026-000001"))).status).toBe(404);
    expect(db.cotizacion.updateMany).not.toHaveBeenCalled();
  });
});
