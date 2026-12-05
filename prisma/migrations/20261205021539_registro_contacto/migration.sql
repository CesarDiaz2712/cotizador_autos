-- AlterTable
ALTER TABLE "cotizaciones" ALTER COLUMN "token_acceso" SET DEFAULT gen_random_uuid()::text;
