// GET /api/sesion — ¿El prospecto puede recotizar sin recapturar datos? (RF-17)
// Si la sesión es válida, la renueva otras 24 h desde este acceso.
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { COOKIE_SESION, crearTokenSesion, leerTokenSesion, opcionesCookie } from "@/lib/sesion";

export async function GET() {
  const almacen = await cookies();
  const sesion = leerTokenSesion(almacen.get(COOKIE_SESION)?.value);
  if (!sesion) return NextResponse.json({ activa: false });

  // Datos capturados en ESTA sesión, no los del lead (RS-05)
  const registro = await prisma.registroContacto.findUnique({
    where: { id: sesion.registroId },
    select: { leadId: true, nombre: true, fechaNacimiento: true },
  });
  if (!registro || registro.leadId !== sesion.leadId) {
    const res = NextResponse.json({ activa: false });
    res.cookies.delete(COOKIE_SESION);
    return res;
  }

  const res = NextResponse.json({
    activa: true,
    nombre: registro.nombre,
    fechaNacimiento: registro.fechaNacimiento.toISOString().slice(0, 10), // para filtrar plazos por edad (RN-11)
  });
  res.cookies.set(COOKIE_SESION, crearTokenSesion(sesion), opcionesCookie);
  return res;
}
