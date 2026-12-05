// GET /api/catalogo — Autos activos agrupados para la selección en cascada (RF-07, RC-01, RC-02)
import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";

export interface VersionCatalogo {
  id: string;
  version: string;
  anioModelo: number;
  precioLista: string;
  tipoVehiculo: string;
  porcentajeSeguroAnual: string;
  imagenUrl: string | null;
}
export interface ModeloCatalogo {
  modelo: string;
  versiones: VersionCatalogo[];
}
export interface MarcaCatalogo {
  marca: string;
  modelos: ModeloCatalogo[];
}

export async function GET() {
  await connection();
  const autos = await prisma.auto.findMany({
    where: { activo: true },
    include: { tipoVehiculo: true },
    orderBy: [{ marca: "asc" }, { modelo: "asc" }, { version: "asc" }, { anioModelo: "desc" }],
  });

  const marcas: MarcaCatalogo[] = [];
  for (const a of autos) {
    let marca = marcas.find((m) => m.marca === a.marca);
    if (!marca) marcas.push((marca = { marca: a.marca, modelos: [] }));
    let modelo = marca.modelos.find((m) => m.modelo === a.modelo);
    if (!modelo) marca.modelos.push((modelo = { modelo: a.modelo, versiones: [] }));
    modelo.versiones.push({
      id: a.id,
      version: a.version,
      anioModelo: a.anioModelo,
      precioLista: a.precioLista.toFixed(2),
      tipoVehiculo: a.tipoVehiculo.nombre,
      porcentajeSeguroAnual: a.tipoVehiculo.porcentajeSeguroAnual.toFixed(4),
      imagenUrl: a.imagenUrl,
    });
  }

  return NextResponse.json({ marcas }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=60" } });
}
