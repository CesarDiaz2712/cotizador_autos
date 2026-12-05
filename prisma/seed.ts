// Datos iniciales del Cotizador AlejoCredi (ERS sección 4.1 y 4.5)
// Ejecutar con: npx prisma db seed
import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, TipoFinanciera } from "../src/generated/prisma/client";

const adapter = new PrismaPg({
  connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

// ---------- Financieras (sección 4.1) ----------
const financieras = [
  {
    clave: "CASA",
    nombre: "AlejoCredi",
    tipo: TipoFinanciera.CASA,
    tasaAnual: "0.1490",
    comisionApertura: "0.0200",
    engancheMinimo: "0.1000",
    plazosMeses: [12, 24, 36, 48, 60],
    seguroVidaAlMillar: "0.6000",
  },
  {
    clave: "BBVA",
    nombre: "BBVA",
    tipo: TipoFinanciera.EXTERNA,
    tasaAnual: "0.1890",
    comisionApertura: "0.0300",
    engancheMinimo: "0.2000",
    plazosMeses: [12, 24, 36, 48],
    seguroVidaAlMillar: "0.7500",
  },
];

const comunes = {
  ivaIntereses: "0.1600",
  ivaComision: "0.1600",
  derechosPoliza: "600.00",
  ivaSeguroAuto: "0.1600",
  montoMinimo: "50000.00",
  montoMaximo: "1500000.00",
  edadMinima: 18,
  edadMaximaAlTermino: 70,
  vigenciaDias: 15,
  activa: true,
};

// ---------- Seguro de auto por tipo de vehículo ----------
const tiposVehiculo = [
  { nombre: "Subcompacto", porcentajeSeguroAnual: "0.0400" },
  { nombre: "Sedán compacto", porcentajeSeguroAnual: "0.0450" },
  { nombre: "SUV / Crossover", porcentajeSeguroAnual: "0.0500" },
  { nombre: "Pickup", porcentajeSeguroAnual: "0.0550" },
  { nombre: "Premium / Lujo", porcentajeSeguroAnual: "0.0650" },
];

function leerCatalogo(ruta: string) {
  const lineas = readFileSync(ruta, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  const [encabezado, ...filas] = lineas;
  const columnas = encabezado.split(",");
  return filas.map((fila, i) => {
    const valores = fila.split(",");
    if (valores.length !== columnas.length) {
      throw new Error(`Fila ${i + 2} del catálogo tiene ${valores.length} columnas; se esperaban ${columnas.length}`);
    }
    return Object.fromEntries(columnas.map((c, j) => [c, valores[j].trim()]));
  });
}

async function main() {
  for (const f of financieras) {
    const data = { ...comunes, ...f };
    await prisma.financiera.upsert({ where: { clave: f.clave }, update: data, create: data });
  }
  console.log(`Financieras: ${financieras.length}`);

  for (const t of tiposVehiculo) {
    await prisma.tipoVehiculo.upsert({ where: { nombre: t.nombre }, update: t, create: t });
  }
  console.log(`Tipos de vehículo: ${tiposVehiculo.length}`);

  const tipos = new Map(
    (await prisma.tipoVehiculo.findMany()).map((t) => [t.nombre, t.id]),
  );

  const autos = leerCatalogo(join(process.cwd(), "prisma", "data", "catalogo.csv"));
  for (const a of autos) {
    const tipoVehiculoId = tipos.get(a.tipo_vehiculo);
    if (!tipoVehiculoId) {
      throw new Error(`Tipo de vehículo desconocido en el catálogo: "${a.tipo_vehiculo}"`);
    }
    const anioModelo = Number(a.anio_modelo);
    const data = {
      marca: a.marca,
      modelo: a.modelo,
      version: a.version,
      anioModelo,
      tipoVehiculoId,
      precioLista: a.precio_lista,
      imagenUrl: a.imagen_url || null,
      activo: a.activo !== "false",
    };
    await prisma.auto.upsert({
      where: {
        marca_modelo_version_anioModelo: {
          marca: a.marca,
          modelo: a.modelo,
          version: a.version,
          anioModelo,
        },
      },
      update: data,
      create: data,
    });
  }
  console.log(`Autos en catálogo: ${autos.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
