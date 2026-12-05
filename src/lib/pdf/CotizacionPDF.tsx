// PDF de la solicitud de cotización (ERS sección 7: RP-01 a RP-11; leyendas del Anexo B)
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { FilaAmortizacion, ResumenCotizacion } from "@/lib/calculo";
import { EMPRESA } from "@/lib/empresa";
import { formatearFechaCorta, formatearFechaLarga, formatearPesos, formatearPorcentaje } from "@/lib/formato";

export interface DatosPdfCotizacion {
  folio: string;
  emitidaEn: Date;
  vigenteHasta: Date;
  solicitante: { nombreCompleto: string; fechaNacimiento: Date; celular: string; correo: string; estado: string };
  vehiculo: { descripcion: string; tipo: string };
  financiera: { nombre: string; esExterna: boolean };
  plazoMeses: number;
  modoSeguro: "CONTADO" | "CREDITO";
  resumen: ResumenCotizacion;
  tabla: FilaAmortizacion[];
}

// Colores en tonos oscuros: el PDF se lee bien impreso en blanco y negro (RP-11)
const AZUL = "#12355B";
const TURQUESA = "#1B9AAA";
const GRIS_TEXTO = "#333333";
const GRIS_SUAVE = "#666666";
const GRIS_LINEA = "#C8D1DA";
const FONDO_ALTERNO = "#F2F5F8";

const estilos = StyleSheet.create({
  pagina: { paddingTop: 36, paddingBottom: 56, paddingHorizontal: 36, fontSize: 9, fontFamily: "Helvetica", color: GRIS_TEXTO },
  encabezado: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderBottomWidth: 2, borderBottomColor: TURQUESA, paddingBottom: 8, marginBottom: 12 },
  marca: { fontSize: 18, fontFamily: "Helvetica-Bold", color: AZUL, letterSpacing: 2 },
  titulo: { fontSize: 11, fontFamily: "Helvetica-Bold", color: AZUL, marginTop: 2 },
  datosFolio: { textAlign: "right" },
  folio: { fontSize: 11, fontFamily: "Helvetica-Bold", color: AZUL },
  textoSuave: { color: GRIS_SUAVE },
  seccion: { marginBottom: 10 },
  tituloSeccion: { fontSize: 10, fontFamily: "Helvetica-Bold", color: AZUL, borderBottomWidth: 0.5, borderBottomColor: GRIS_LINEA, paddingBottom: 3, marginBottom: 5 },
  dosColumnas: { flexDirection: "row", gap: 16 },
  columna: { flex: 1 },
  renglonDato: { flexDirection: "row", paddingVertical: 1.5 },
  etiqueta: { width: "48%", color: GRIS_SUAVE },
  valor: { width: "52%", fontFamily: "Helvetica-Bold" },
  cajaResumen: { flexDirection: "row", borderWidth: 1, borderColor: AZUL, marginBottom: 6 },
  celdaResumen: { flex: 1, padding: 6, borderRightWidth: 0.5, borderRightColor: GRIS_LINEA },
  celdaResumenUltima: { flex: 1, padding: 6 },
  numeroResumen: { fontSize: 12, fontFamily: "Helvetica-Bold", color: AZUL, marginTop: 2 },
  leyendaCat: { fontSize: 8, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  // Tabla de amortización
  filaEncabezadoTabla: { flexDirection: "row", backgroundColor: AZUL, color: "#FFFFFF", fontFamily: "Helvetica-Bold", fontSize: 7 },
  filaTabla: { flexDirection: "row", fontSize: 7, borderBottomWidth: 0.3, borderBottomColor: GRIS_LINEA },
  filaTablaAlterna: { backgroundColor: FONDO_ALTERNO },
  celdaMes: { width: "7%", padding: 3, textAlign: "center" },
  celdaMonto: { width: "11.625%", padding: 3, textAlign: "right" },
  leyendas: { marginTop: 10, fontSize: 7.5, color: GRIS_SUAVE, lineHeight: 1.35 },
  pie: { position: "absolute", bottom: 20, left: 36, right: 36, borderTopWidth: 0.5, borderTopColor: GRIS_LINEA, paddingTop: 5, flexDirection: "row", justifyContent: "space-between", fontSize: 7, color: GRIS_SUAVE },
});

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={estilos.renglonDato}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <Text style={estilos.valor}>{valor}</Text>
    </View>
  );
}

function CeldaResumen({ etiqueta, valor, ultima = false }: { etiqueta: string; valor: string; ultima?: boolean }) {
  return (
    <View style={ultima ? estilos.celdaResumenUltima : estilos.celdaResumen}>
      <Text style={estilos.textoSuave}>{etiqueta}</Text>
      <Text style={estilos.numeroResumen}>{valor}</Text>
    </View>
  );
}

const COLUMNAS_MONTO = ["Saldo inicial", "Capital", "Interés", "IVA", "Seguro de vida", "Renov. seguro", "Pago total", "Saldo final"];

export function CotizacionPDF({ datos }: { datos: DatosPdfCotizacion }) {
  const { resumen } = datos;
  const seguroACredito = datos.modoSeguro === "CREDITO";
  const porcentajeEnganche = formatearPorcentaje(resumen.porcentajeEnganche, 0);
  const plazoMayorA12 = datos.plazoMeses > 12;

  return (
    <Document title={`Cotización ${datos.folio}`} author={EMPRESA.nombreComercial} language="es-MX">
      <Page size="LETTER" style={estilos.pagina}>
        {/* RP-01 Encabezado */}
        <View style={estilos.encabezado} fixed>
          <View>
            <Text style={estilos.marca}>ALEJOCREDI</Text>
            <Text style={estilos.titulo}>Solicitud de cotización de crédito automotriz</Text>
          </View>
          <View style={estilos.datosFolio}>
            <Text style={estilos.folio}>{datos.folio}</Text>
            <Text style={estilos.textoSuave}>Emitida el {formatearFechaLarga(datos.emitidaEn)}</Text>
            <Text style={estilos.textoSuave}>Vigente hasta el {formatearFechaLarga(datos.vigenteHasta)}</Text>
          </View>
        </View>

        {/* RP-02 y RP-03 Solicitante y vehículo */}
        <View style={[estilos.seccion, estilos.dosColumnas]}>
          <View style={estilos.columna}>
            <Text style={estilos.tituloSeccion}>Datos del solicitante</Text>
            <Dato etiqueta="Nombre" valor={datos.solicitante.nombreCompleto} />
            <Dato etiqueta="Fecha de nacimiento" valor={formatearFechaCorta(datos.solicitante.fechaNacimiento)} />
            <Dato etiqueta="Celular" valor={datos.solicitante.celular} />
            <Dato etiqueta="Correo" valor={datos.solicitante.correo} />
            <Dato etiqueta="Estado" valor={datos.solicitante.estado} />
          </View>
          <View style={estilos.columna}>
            <Text style={estilos.tituloSeccion}>Vehículo</Text>
            <Dato etiqueta="Auto" valor={datos.vehiculo.descripcion} />
            <Dato etiqueta="Tipo" valor={datos.vehiculo.tipo} />
            <Dato etiqueta="Precio de contado" valor={formatearPesos(resumen.precio)} />
            <Text style={[estilos.textoSuave, { fontSize: 7, marginTop: 3 }]}>Precio de lista sujeto a cambio sin previo aviso.</Text>
          </View>
        </View>

        {/* RP-04 Condiciones */}
        <View style={estilos.seccion}>
          <Text style={estilos.tituloSeccion}>Condiciones del crédito</Text>
          <View style={estilos.dosColumnas}>
            <View style={estilos.columna}>
              <Dato etiqueta="Financiera" valor={datos.financiera.nombre} />
              <Dato etiqueta="Plazo" valor={`${datos.plazoMeses} meses`} />
              <Dato etiqueta="Tasa de interés anual fija" valor={`${formatearPorcentaje(resumen.tasaAnual)} sin IVA`} />
              <Dato etiqueta="Enganche" valor={`${formatearPesos(resumen.enganche)} (${porcentajeEnganche})`} />
              <Dato etiqueta="Comisión por apertura con IVA" valor={formatearPesos(resumen.comisionConIva)} />
            </View>
            <View style={estilos.columna}>
              <Dato etiqueta="Seguro de auto (prima anual)" valor={formatearPesos(resumen.primaSeguroAnual)} />
              <Dato etiqueta="Pago del seguro de auto" valor={seguroACredito ? "A crédito" : "De contado"} />
              <Dato etiqueta="Seguro de vida" valor={`Incluido, ${formatearPesos(resumen.totalSeguroVida)} en total`} />
              <Dato etiqueta="Monto financiado" valor={formatearPesos(resumen.montoFinanciado)} />
            </View>
          </View>
        </View>

        {/* RP-05 Resumen de pagos */}
        <View style={estilos.seccion}>
          <Text style={estilos.tituloSeccion}>Resumen de pagos</Text>
          <View style={estilos.cajaResumen}>
            <CeldaResumen etiqueta="Desembolso inicial" valor={formatearPesos(resumen.desembolsoInicial)} />
            <CeldaResumen etiqueta="Pago del Mes 1" valor={formatearPesos(resumen.pagoMes1)} />
            {plazoMayorA12 && resumen.pagoMes13 && (
              <CeldaResumen etiqueta="Pago a partir del Mes 13" valor={formatearPesos(resumen.pagoMes13)} />
            )}
            <CeldaResumen etiqueta="Total a pagar" valor={formatearPesos(resumen.totalPagar)} ultima />
          </View>
          <Text style={estilos.leyendaCat}>
            CAT PROMEDIO {formatearPorcentaje(resumen.cat)} sin IVA. Para fines informativos y de comparación. Tasa de interés
            anual fija de {formatearPorcentaje(resumen.tasaAnual)} sin IVA. Fecha de cálculo: {formatearFechaLarga(datos.emitidaEn)}.
          </Text>
          {!seguroACredito && plazoMayorA12 && (
            <Text style={estilos.textoSuave}>
              Las renovaciones anuales del seguro de auto se pagan de contado en cada aniversario: {formatearPesos(resumen.renovacionesDeContado)} estimados en total.
            </Text>
          )}
        </View>

        {/* RP-06 Tabla de amortización: el encabezado se repite en cada página */}
        <Text style={estilos.tituloSeccion}>Tabla de amortización</Text>
        <View style={estilos.filaEncabezadoTabla} fixed>
          <Text style={estilos.celdaMes}>Mes</Text>
          {COLUMNAS_MONTO.map((columna) => (
            <Text key={columna} style={estilos.celdaMonto}>{columna}</Text>
          ))}
        </View>
        {datos.tabla.map((fila, indice) => (
          <View key={fila.mes} style={indice % 2 === 1 ? [estilos.filaTabla, estilos.filaTablaAlterna] : estilos.filaTabla} wrap={false}>
            <Text style={estilos.celdaMes}>Mes {fila.mes}</Text>
            <Text style={estilos.celdaMonto}>{formatearPesos(fila.saldoInicial)}</Text>
            <Text style={estilos.celdaMonto}>{formatearPesos(fila.capital)}</Text>
            <Text style={estilos.celdaMonto}>{formatearPesos(fila.interes)}</Text>
            <Text style={estilos.celdaMonto}>{formatearPesos(fila.ivaInteres)}</Text>
            <Text style={estilos.celdaMonto}>{formatearPesos(fila.seguroVida)}</Text>
            <Text style={estilos.celdaMonto}>{Number(fila.renovacionSeguro) > 0 ? formatearPesos(fila.renovacionSeguro) : "—"}</Text>
            <Text style={[estilos.celdaMonto, { fontFamily: "Helvetica-Bold" }]}>{formatearPesos(fila.pagoTotal)}</Text>
            <Text style={estilos.celdaMonto}>{formatearPesos(fila.saldoFinal)}</Text>
          </View>
        ))}

        {/* RP-07 y RP-08 Vigencia y leyendas */}
        <View style={estilos.leyendas} wrap={false}>
          <Text>Vigencia: esta cotización es válida hasta el {formatearFechaLarga(datos.vigenteHasta)}.</Text>
          {datos.financiera.esExterna ? (
            <Text>
              Estimación con fines informativos. Las condiciones finales del crédito las determina {datos.financiera.nombre} conforme a sus políticas.
            </Text>
          ) : (
            <Text>
              Cotización informativa, sin validez contractual. El otorgamiento del crédito está sujeto a la aprobación de {EMPRESA.nombreComercial} y a
              la verificación de la información del solicitante.
            </Text>
          )}
          <Text>
            Primas estimadas. Las coberturas, sumas aseguradas y condiciones están sujetas a la póliza que emita la aseguradora. El seguro de vida
            está exento de IVA; la prima del seguro de auto incluye derechos de póliza e IVA.
          </Text>
        </View>

        {/* RP-09 Pie de página */}
        <View style={estilos.pie} fixed>
          <Text>
            {EMPRESA.razonSocial} · {EMPRESA.domicilio} · {EMPRESA.telefono} · Aviso de privacidad: {EMPRESA.urlAvisoPrivacidad}
          </Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
