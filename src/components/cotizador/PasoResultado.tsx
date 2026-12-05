"use client";
// Paso 3 · Tu cotización (RF-14 a RF-16, RF-19, RI-07 a RI-09)
import { useState } from "react";
import { formatearFechaLarga, formatearPesos, formatearPorcentaje } from "@/lib/formato";
import { EMPRESA } from "@/lib/empresa";
import { IlustracionAuto } from "./IlustracionAuto";
import { Antetitulo, claseBotonOscuro, claseBotonPrincipal, claseBotonSecundario, Contenedor, Subtitulo, Tarjeta, Titulo } from "./ui";
import type { CotizacionGuardada } from "./tipos";

const COLUMNAS = ["Mes", "Saldo inicial", "Capital", "Interés", "IVA", "Seguro de vida", "Renov. seguro", "Pago total", "Saldo final"];

type EstadoContacto = { estado: "inicial" | "enviando" | "listo" | "error"; mensaje: string };

export function PasoResultado({
  cotizacion,
  alRecotizar,
  alVencerSesion,
}: {
  cotizacion: CotizacionGuardada;
  alRecotizar: () => void;
  alVencerSesion: () => void;
}) {
  const { resumen, tabla } = cotizacion;
  const [contacto, setContacto] = useState<EstadoContacto>({ estado: "inicial", mensaje: "" });
  const esExterna = cotizacion.financiera !== EMPRESA.nombreComercial;
  const seguroACredito = cotizacion.modoSeguro === "CREDITO";

  async function solicitarContacto() {
    setContacto({ estado: "enviando", mensaje: "" });
    try {
      const respuesta = await fetch(`/api/cotizaciones/${cotizacion.folio}/contacto?t=${encodeURIComponent(cotizacion.tokenAcceso)}`, { method: "POST" });
      if (respuesta.status === 401) return alVencerSesion();
      const cuerpo = await respuesta.json();
      // 409: ya lo había pedido; también se muestra como confirmado
      if (respuesta.ok || respuesta.status === 409) setContacto({ estado: "listo", mensaje: cuerpo.mensaje });
      else setContacto({ estado: "error", mensaje: cuerpo.mensaje ?? "No pudimos registrar tu solicitud." });
    } catch {
      setContacto({ estado: "error", mensaje: "No pudimos conectarnos. Inténtalo de nuevo." });
    }
  }

  const pagoInicial: [string, string][] = [
    ["Enganche", formatearPesos(resumen.enganche)],
    ["Comisión por apertura con IVA", formatearPesos(resumen.comisionConIva)],
    ["Seguro de auto (primer año)", seguroACredito ? "Financiado" : formatearPesos(resumen.primaSeguroAnual)],
  ];
  const condiciones: [string, string][] = [
    ["Financiera", cotizacion.financiera],
    ["Plazo", `${cotizacion.plazoMeses} meses`],
    ["Tasa de interés anual fija", `${formatearPorcentaje(resumen.tasaAnual)} sin IVA`],
    ["Enganche", `${formatearPesos(resumen.enganche)} (${formatearPorcentaje(resumen.porcentajeEnganche, 0)})`],
    ["Seguro de auto", `${formatearPesos(resumen.primaSeguroAnual)} al año · ${seguroACredito ? "a crédito" : "de contado"}`],
    ["Seguro de vida", `Incluido · ${formatearPesos(resumen.totalSeguroVida)} en total`],
    ["Monto financiado", formatearPesos(resumen.montoFinanciado)],
    ["Total a pagar", formatearPesos(resumen.totalPagar)],
  ];

  return (
    <Contenedor className="py-8">
      <Antetitulo>Paso 3 de 3</Antetitulo>
      <Titulo>Tu cotización está lista</Titulo>
      <p className="mt-1.5 text-sm text-gris">Folio {cotizacion.folio} · Vigente hasta el {formatearFechaLarga(cotizacion.vigenteHasta)}</p>

      <div className="mt-6 grid items-start gap-7 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-7">
          {/* Auto y condiciones (RF-14) */}
          <Tarjeta className="overflow-hidden">
            <div className="flex flex-col gap-4 bg-[radial-gradient(120%_90%_at_50%_100%,#dfe9f2_0,#f7fafc_60%,#fff_100%)] p-6 sm:flex-row sm:items-center sm:px-7">
              <IlustracionAuto className="w-full max-w-[240px]" />
              <div>
                <p className="font-titulo text-[22px] font-extrabold tracking-tight">{cotizacion.auto}</p>
                <p className="text-sm text-gris">{cotizacion.tipoVehiculo} · Precio de lista {formatearPesos(resumen.precio)}</p>
              </div>
            </div>
            <dl className="grid gap-x-8 px-6 pb-4 text-sm xl:grid-cols-2 sm:px-7">
              {condiciones.map(([etiqueta, valor]) => (
                <div key={etiqueta} className="flex justify-between gap-4 border-t border-linea py-3">
                  <dt className="text-gris">{etiqueta}</dt>
                  <dd className="cifra text-right font-semibold">{valor}</dd>
                </div>
              ))}
            </dl>
          </Tarjeta>

          {/* Leyendas (Anexo B) */}
          <div className="space-y-2 text-[11.5px] leading-relaxed text-gris-claro">
            <p><b className="text-gris">CAT PROMEDIO {formatearPorcentaje(resumen.cat)} sin IVA.</b> Para fines informativos y de comparación.</p>
            <p>
              {esExterna
                ? `Estimación con fines informativos. Las condiciones finales del crédito las determina ${cotizacion.financiera} conforme a sus políticas.`
                : `Cotización informativa, sin validez contractual. El otorgamiento del crédito está sujeto a la aprobación de ${EMPRESA.nombreComercial} y a la verificación de la información del solicitante.`}
            </p>
            <p>Primas estimadas. Las coberturas, sumas aseguradas y condiciones están sujetas a la póliza que emita la aseguradora.</p>
          </div>
        </div>

        {/* Resumen y acciones (RI-09) */}
        <aside className="lg:sticky lg:top-5">
          <Tarjeta className="overflow-hidden">
            <div className="bg-gradient-to-br from-azul via-azul-medio to-[#1b6a86] px-6 py-6 text-white">
              <p className="text-[13.5px] text-white/75">Tu mensualidad</p>
              <p className="cifra text-[44px] font-extrabold">{formatearPesos(resumen.pagoMes1)}</p>
              <p className="text-[13px] text-white/80">
                {cotizacion.plazoMeses} meses{resumen.pagoMes13 && resumen.pagoMes13 !== resumen.pagoMes1 ? ` · desde el Mes 13: ${formatearPesos(resumen.pagoMes13)}` : ""}
              </p>
            </div>
            <div className="px-6 py-5 text-sm">
              <p className="mb-1.5 text-[13px] font-bold tracking-wide text-gris">PAGO INICIAL</p>
              {pagoInicial.map(([etiqueta, valor]) => (
                <div key={etiqueta} className="flex justify-between py-1.5"><span className="text-gris">{etiqueta}</span><span className="cifra">{valor}</span></div>
              ))}
              <div className="mt-1.5 flex justify-between border-t border-linea pt-3 text-[15px] font-bold"><span>Pago inicial total</span><span className="cifra">{formatearPesos(resumen.desembolsoInicial)}</span></div>
              {!seguroACredito && Number(resumen.renovacionesDeContado) > 0 && (
                <p className="mt-2 text-xs text-gris">Renovaciones del seguro de auto de contado: {formatearPesos(resumen.renovacionesDeContado)} estimados en total.</p>
              )}

              <div className="mt-5 flex flex-col gap-2.5">
                <a href={`/api/cotizaciones/${cotizacion.folio}/pdf?t=${encodeURIComponent(cotizacion.tokenAcceso)}`} className={claseBotonPrincipal}>Descargar PDF</a>
                <button type="button" onClick={solicitarContacto} disabled={contacto.estado === "enviando" || contacto.estado === "listo"} className={claseBotonOscuro}>
                  {contacto.estado === "listo" ? "Solicitud enviada ✓" : contacto.estado === "enviando" ? "Enviando…" : "Quiero que me contacten"}
                </button>
                <button type="button" onClick={alRecotizar} className={claseBotonSecundario}>Recotizar</button>
              </div>
              {contacto.mensaje && (
                <p className={`mt-3 text-sm ${contacto.estado === "error" ? "text-error" : "text-turquesa-oscuro"}`} role="status">{contacto.mensaje}</p>
              )}
            </div>
          </Tarjeta>
        </aside>
      </div>

      {/* Tabla de amortización con desplazamiento horizontal en celular (RF-15, RI-08) */}
          <Tarjeta className="mt-7 p-6 sm:px-7">
            <Subtitulo>Tabla de amortización</Subtitulo>
            <div className="mt-4 overflow-x-auto">
              <table className="cifra w-full min-w-[780px] text-right text-[13.5px]">
                <thead>
                  <tr className="text-xs font-semibold text-gris">
                    {COLUMNAS.map((columna) => (
                      <th key={columna} scope="col" className="border-b border-linea px-3 pb-3 font-semibold first:pl-0 first:text-left">{columna}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tabla.map((fila) => (
                    <tr key={fila.mes} className="border-b border-linea/70 last:border-0">
                      <th scope="row" className="py-2.5 pr-3 text-left font-medium whitespace-nowrap">Mes {fila.mes}</th>
                      <td className="px-3">{formatearPesos(fila.saldoInicial)}</td>
                      <td className="px-3">{formatearPesos(fila.capital)}</td>
                      <td className="px-3">{formatearPesos(fila.interes)}</td>
                      <td className="px-3">{formatearPesos(fila.ivaInteres)}</td>
                      <td className="px-3">{formatearPesos(fila.seguroVida)}</td>
                      <td className="px-3">{Number(fila.renovacionSeguro) > 0 ? formatearPesos(fila.renovacionSeguro) : "—"}</td>
                      <td className="px-3 font-bold text-azul">{formatearPesos(fila.pagoTotal)}</td>
                      <td className="pl-3">{formatearPesos(fila.saldoFinal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Tarjeta>
    </Contenedor>
  );
}
