// Cliente de Prisma para la aplicación (usa la conexión con pooler: DATABASE_URL)
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalParaPrisma = globalThis as unknown as { prisma?: PrismaClient };

function crearCliente() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
  return new PrismaClient({ adapter });
}

// En desarrollo, Next.js recarga módulos: reutilizamos el cliente para no abrir conexiones de más.
export const prisma = globalParaPrisma.prisma ?? crearCliente();
if (process.env.NODE_ENV !== "production") globalParaPrisma.prisma = prisma;
