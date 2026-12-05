// Folio consecutivo por año: COT-AAAA-NNNNNN (RN-07)

import type { Prisma } from "@/generated/prisma/client";

/** Cliente de Prisma o transacción: solo necesitamos la tabla de consecutivos. */
type ClienteFolios = Pick<Prisma.TransactionClient, "folioConsecutivo">;

export function formatearFolio(anio: number, consecutivo: number): string {
  return `COT-${anio}-${String(consecutivo).padStart(6, "0")}`;
}

/**
 * Reserva el siguiente folio del año. El incremento ocurre en la base de datos en una sola
 * instrucción, así dos cotizaciones simultáneas nunca reciben el mismo número.
 */
export async function siguienteFolio(cliente: ClienteFolios, fecha = new Date()): Promise<string> {
  const anio = fecha.getFullYear();
  const consecutivo = await cliente.folioConsecutivo.upsert({
    where: { anio },
    create: { anio, ultimo: 1 },
    update: { ultimo: { increment: 1 } },
  });
  return formatearFolio(anio, consecutivo.ultimo);
}
