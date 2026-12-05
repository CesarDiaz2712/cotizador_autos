/*
  Warnings:

  - A unique constraint covering the columns `[token_acceso]` on the table `cotizaciones` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "cotizaciones" ADD COLUMN     "registro_contacto_id" TEXT,
ADD COLUMN     "token_acceso" VARCHAR(64) NOT NULL DEFAULT gen_random_uuid()::text;

-- CreateTable
CREATE TABLE "registros_contacto" (
    "id" TEXT NOT NULL,
    "lead_id" TEXT NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,
    "apellidos" VARCHAR(120) NOT NULL,
    "fecha_nacimiento" DATE NOT NULL,
    "celular" VARCHAR(10) NOT NULL,
    "correo" VARCHAR(160) NOT NULL,
    "estado" VARCHAR(40) NOT NULL,
    "utm_source" VARCHAR(100),
    "utm_medium" VARCHAR(100),
    "utm_campaign" VARCHAR(100),
    "aviso_aceptado_en" TIMESTAMP(3) NOT NULL,
    "aviso_ip" VARCHAR(45) NOT NULL,
    "acepta_promociones" BOOLEAN NOT NULL DEFAULT false,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registros_contacto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "registros_contacto_lead_id_creado_en_idx" ON "registros_contacto"("lead_id", "creado_en");

-- CreateIndex
CREATE UNIQUE INDEX "cotizaciones_token_acceso_key" ON "cotizaciones"("token_acceso");

-- AddForeignKey
ALTER TABLE "registros_contacto" ADD CONSTRAINT "registros_contacto_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cotizaciones" ADD CONSTRAINT "cotizaciones_registro_contacto_id_fkey" FOREIGN KEY ("registro_contacto_id") REFERENCES "registros_contacto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "registros_contacto" ENABLE ROW LEVEL SECURITY;
