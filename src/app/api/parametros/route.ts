// GET /api/parametros — Condiciones de cada financiera activa para la vista previa en el navegador (RF-09, RF-12)
// Son los mismos datos que se muestran en la cotización; no hay información secreta.
import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { aParametrosMotor } from "@/lib/parametros";

export async function GET() {
  await connection();
  const financieras = await prisma.financiera.findMany({
    where: { activa: true },
    orderBy: { tipo: "asc" }, // primero la de casa
  });

  return NextResponse.json(
    {
      financieras: financieras.map((registro) => ({
        ...aParametrosMotor(registro),
        tipo: registro.tipo,
        vigenciaDias: registro.vigenciaDias,
      })),
    },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=60" } },
  );
}
