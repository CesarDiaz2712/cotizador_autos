-- CreateEnum
CREATE TYPE "TipoFinanciera" AS ENUM ('CASA', 'EXTERNA');

-- CreateEnum
CREATE TYPE "ModoSeguro" AS ENUM ('CONTADO', 'CREDITO');

-- CreateEnum
CREATE TYPE "EstatusLead" AS ENUM ('NUEVO', 'CONTACTADO', 'EN_TRAMITE', 'APROBADO', 'RECHAZADO', 'VENDIDO');

-- CreateEnum
CREATE TYPE "TipoCorreo" AS ENUM ('LEAD_NUEVO', 'LEAD_REACTIVADO', 'SOLICITA_CONTACTO');

-- CreateEnum
CREATE TYPE "ResultadoEnvio" AS ENUM ('ENVIADO', 'FALLIDO');

-- CreateTable
CREATE TABLE "leads" (
    "id" TEXT NOT NULL,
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
    "estatus" "EstatusLead" NOT NULL DEFAULT 'NUEVO',
    "ultima_actividad_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimo_correo_en" TIMESTAMP(3),
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cotizaciones" (
    "id" TEXT NOT NULL,
    "folio" VARCHAR(20) NOT NULL,
    "lead_id" TEXT NOT NULL,
    "auto_id" TEXT NOT NULL,
    "financiera_id" INTEGER NOT NULL,
    "auto_descripcion" VARCHAR(200) NOT NULL,
    "tipo_vehiculo" VARCHAR(40) NOT NULL,
    "precio" DECIMAL(14,2) NOT NULL,
    "enganche" DECIMAL(14,2) NOT NULL,
    "plazo_meses" INTEGER NOT NULL,
    "modo_seguro" "ModoSeguro" NOT NULL,
    "monto_financiado" DECIMAL(14,2) NOT NULL,
    "comision_con_iva" DECIMAL(14,2) NOT NULL,
    "prima_seguro_anual" DECIMAL(14,2) NOT NULL,
    "pago_credito" DECIMAL(14,2) NOT NULL,
    "pago_mes_1" DECIMAL(14,2) NOT NULL,
    "pago_mes_13" DECIMAL(14,2),
    "desembolso_inicial" DECIMAL(14,2) NOT NULL,
    "total_pagar" DECIMAL(14,2) NOT NULL,
    "cat" DECIMAL(7,4) NOT NULL,
    "parametros" JSONB NOT NULL,
    "vigente_hasta" TIMESTAMP(3) NOT NULL,
    "contacto_solicitado_en" TIMESTAMP(3),
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cotizaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financieras" (
    "id" SERIAL NOT NULL,
    "clave" VARCHAR(20) NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,
    "tipo" "TipoFinanciera" NOT NULL,
    "tasa_anual" DECIMAL(6,4) NOT NULL,
    "iva_intereses" DECIMAL(5,4) NOT NULL,
    "comision_apertura" DECIMAL(6,4) NOT NULL,
    "iva_comision" DECIMAL(5,4) NOT NULL,
    "enganche_minimo" DECIMAL(5,4) NOT NULL,
    "plazos_meses" INTEGER[],
    "seguro_vida_al_millar" DECIMAL(6,4) NOT NULL,
    "derechos_poliza" DECIMAL(10,2) NOT NULL,
    "iva_seguro_auto" DECIMAL(5,4) NOT NULL,
    "monto_minimo" DECIMAL(14,2) NOT NULL,
    "monto_maximo" DECIMAL(14,2) NOT NULL,
    "edad_minima" INTEGER NOT NULL DEFAULT 18,
    "edad_maxima_al_termino" INTEGER NOT NULL DEFAULT 70,
    "vigencia_dias" INTEGER NOT NULL DEFAULT 15,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "vigencia_desde" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "financieras_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tipos_vehiculo" (
    "id" SERIAL NOT NULL,
    "nombre" VARCHAR(40) NOT NULL,
    "porcentaje_seguro_anual" DECIMAL(5,4) NOT NULL,

    CONSTRAINT "tipos_vehiculo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "autos" (
    "id" TEXT NOT NULL,
    "marca" VARCHAR(60) NOT NULL,
    "modelo" VARCHAR(60) NOT NULL,
    "version" VARCHAR(100) NOT NULL,
    "anio_modelo" INTEGER NOT NULL,
    "tipo_vehiculo_id" INTEGER NOT NULL,
    "precio_lista" DECIMAL(14,2) NOT NULL,
    "imagen_url" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "autos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "folios_consecutivo" (
    "anio" INTEGER NOT NULL,
    "ultimo" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "folios_consecutivo_pkey" PRIMARY KEY ("anio")
);

-- CreateTable
CREATE TABLE "envios_correo" (
    "id" TEXT NOT NULL,
    "lead_id" TEXT NOT NULL,
    "cotizacion_id" TEXT,
    "tipo" "TipoCorreo" NOT NULL,
    "destinatario" VARCHAR(160) NOT NULL,
    "resultado" "ResultadoEnvio" NOT NULL,
    "proveedor_id" VARCHAR(100),
    "error" TEXT,
    "enviado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "envios_correo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "leads_celular_key" ON "leads"("celular");

-- CreateIndex
CREATE UNIQUE INDEX "leads_correo_key" ON "leads"("correo");

-- CreateIndex
CREATE INDEX "leads_estatus_creado_en_idx" ON "leads"("estatus", "creado_en");

-- CreateIndex
CREATE UNIQUE INDEX "cotizaciones_folio_key" ON "cotizaciones"("folio");

-- CreateIndex
CREATE INDEX "cotizaciones_lead_id_creado_en_idx" ON "cotizaciones"("lead_id", "creado_en");

-- CreateIndex
CREATE INDEX "cotizaciones_creado_en_idx" ON "cotizaciones"("creado_en");

-- CreateIndex
CREATE UNIQUE INDEX "financieras_clave_key" ON "financieras"("clave");

-- CreateIndex
CREATE UNIQUE INDEX "tipos_vehiculo_nombre_key" ON "tipos_vehiculo"("nombre");

-- CreateIndex
CREATE INDEX "autos_activo_marca_modelo_idx" ON "autos"("activo", "marca", "modelo");

-- CreateIndex
CREATE UNIQUE INDEX "autos_marca_modelo_version_anio_modelo_key" ON "autos"("marca", "modelo", "version", "anio_modelo");

-- CreateIndex
CREATE INDEX "envios_correo_lead_id_enviado_en_idx" ON "envios_correo"("lead_id", "enviado_en");

-- AddForeignKey
ALTER TABLE "cotizaciones" ADD CONSTRAINT "cotizaciones_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cotizaciones" ADD CONSTRAINT "cotizaciones_auto_id_fkey" FOREIGN KEY ("auto_id") REFERENCES "autos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cotizaciones" ADD CONSTRAINT "cotizaciones_financiera_id_fkey" FOREIGN KEY ("financiera_id") REFERENCES "financieras"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "autos" ADD CONSTRAINT "autos_tipo_vehiculo_id_fkey" FOREIGN KEY ("tipo_vehiculo_id") REFERENCES "tipos_vehiculo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "envios_correo" ADD CONSTRAINT "envios_correo_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "envios_correo" ADD CONSTRAINT "envios_correo_cotizacion_id_fkey" FOREIGN KEY ("cotizacion_id") REFERENCES "cotizaciones"("id") ON DELETE SET NULL ON UPDATE CASCADE;
