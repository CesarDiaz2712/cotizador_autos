"use client";
// Paso 2 · Elige tu auto y arma tu plan (RF-07 a RF-13, RI-04 a RI-06)
// Sin useMemo: el React Compiler del proyecto memoriza los cálculos automáticamente.
import { useState, type FormEvent } from "react";
import { cotizar, plazosPermitidos, primaSeguroAnual, validar, type EntradaCotizacion, type ParametrosFinanciera } from "@/lib/calculo";
import { formatearPesos, formatearPesosEnteros, formatearPorcentaje } from "@/lib/formato";
import { IlustracionAuto } from "./IlustracionAuto";
import { Antetitulo, Chip, claseBotonPrincipal, Contenedor, Segmentado, Subtitulo, Tarjeta, Titulo } from "./ui";
import type {
  CotizacionGuardada,
  ErrorNegocio,
  FinancieraPublica,
  MarcaCatalogo,
  ModoSeguro,
  SeleccionCotizacion,
  SesionActiva,
  VersionCatalogo,
} from "./tipos";

const PASO_ENGANCHE = 1000;
const PORCENTAJE_ENGANCHE_SUGERIDO = 0.2;
const ATAJOS_ENGANCHE = [0.1, 0.2, 0.3, 0.4];
const PLAZO_SUGERIDO = 48;
const TODOS = "Todos";

interface Modelo {
  clave: string; // "Nissan|Versa"
  marca: string;
  modelo: string;
  tipoVehiculo: string;
  precioDesde: number;
  imagenUrl: string | null;
  versiones: VersionCatalogo[];
}

interface Props {
  sesion: SesionActiva;
  catalogo: MarcaCatalogo[];
  financieras: FinancieraPublica[];
  seleccionInicial: SeleccionCotizacion | null;
  alCotizar: (cotizacion: CotizacionGuardada, seleccion: SeleccionCotizacion) => void;
  alVencerSesion: () => void;
}

const redondearEnganche = (monto: number) => Math.round(monto / PASO_ENGANCHE) * PASO_ENGANCHE;

/** Rango válido del enganche: mínimo de la financiera y máximo que deja el monto financiado ≥ mínimo (RN-01, RN-13). */
function limitesDeEnganche(version: VersionCatalogo, financiera: ParametrosFinanciera, modoSeguro: ModoSeguro) {
  const precio = Number(version.precioLista);
  const minimo = Math.ceil((precio * Number(financiera.engancheMinimo)) / PASO_ENGANCHE) * PASO_ENGANCHE;
  const primaFinanciada = modoSeguro === "CREDITO" ? primaSeguroAnual(precio, version.porcentajeSeguroAnual, financiera).toNumber() : 0;
  const maximo = Math.floor((precio + primaFinanciada - Number(financiera.montoMinimo)) / PASO_ENGANCHE) * PASO_ENGANCHE;
  return { precio, minimo, maximo: Math.max(minimo, Math.min(maximo, precio - PASO_ENGANCHE)) };
}

function intentarCotizar(entrada: EntradaCotizacion, financiera: ParametrosFinanciera) {
  return validar(entrada, financiera).length === 0 ? cotizar(entrada, financiera).resumen : null;
}

export function PasoCotizacion({ sesion, catalogo, financieras, seleccionInicial, alCotizar, alVencerSesion }: Props) {
  const fechaNacimiento = new Date(`${sesion.fechaNacimiento}T00:00:00Z`);

  // ---------- Catálogo agrupado por modelo (RF-07, RC-01) ----------
  const modelos: Modelo[] = catalogo.flatMap((m) =>
    m.modelos.map((mo) => ({
      clave: `${m.marca}|${mo.modelo}`,
      marca: m.marca,
      modelo: mo.modelo,
      tipoVehiculo: mo.versiones[0]?.tipoVehiculo ?? "",
      precioDesde: Math.min(...mo.versiones.map((v) => Number(v.precioLista))),
      imagenUrl: mo.versiones.find((v) => v.imagenUrl)?.imagenUrl ?? null,
      versiones: mo.versiones,
    })),
  );
  const tipos = [TODOS, ...new Set(modelos.map((m) => m.tipoVehiculo))];

  const [filtroTipo, setFiltroTipo] = useState(TODOS);
  const [claveModelo, setClaveModelo] = useState(
    seleccionInicial ? `${seleccionInicial.marca}|${seleccionInicial.modelo}` : (modelos[0]?.clave ?? ""),
  );
  const [autoIdElegido, setAutoIdElegido] = useState(seleccionInicial?.autoId ?? "");
  const [financieraClave, setFinancieraClave] = useState(seleccionInicial?.financieraClave ?? financieras[0]?.clave ?? "");
  const [plazoElegido, setPlazoElegido] = useState<number | null>(seleccionInicial?.plazoMeses ?? null);
  const [engancheElegido, setEngancheElegido] = useState<number | null>(seleccionInicial?.enganche ?? null);
  const [modoSeguro, setModoSeguro] = useState<ModoSeguro>(seleccionInicial?.modoSeguro ?? "CREDITO");
  const [enviando, setEnviando] = useState(false);
  const [erroresServidor, setErroresServidor] = useState<string[]>([]);

  const modelosVisibles = filtroTipo === TODOS ? modelos : modelos.filter((m) => m.tipoVehiculo === filtroTipo);
  const modelo = modelos.find((m) => m.clave === claveModelo) ?? null;
  const version = modelo?.versiones.find((v) => v.id === autoIdElegido) ?? modelo?.versiones[0] ?? null;
  const financiera = financieras.find((f) => f.clave === financieraClave) ?? null;
  const financieraCasa = financieras.find((f) => f.tipo === "CASA") ?? financieras[0] ?? null;

  // ---------- Plazos por financiera y edad (RF-09, RN-11) ----------
  const plazos = financiera ? plazosPermitidos(financiera, fechaNacimiento) : [];
  const plazoMeses =
    plazoElegido !== null && plazos.includes(plazoElegido) ? plazoElegido : (plazos.filter((p) => p <= PLAZO_SUGERIDO).at(-1) ?? plazos.at(-1) ?? 0);

  // ---------- Enganche (RF-08) ----------
  const limites = version && financiera ? limitesDeEnganche(version, financiera, modoSeguro) : null;
  const enganche =
    engancheElegido ??
    (limites ? Math.min(limites.maximo, Math.max(limites.minimo, redondearEnganche(limites.precio * PORCENTAJE_ENGANCHE_SUGERIDO))) : 0);

  const entradaBase = (meses: number): EntradaCotizacion | null =>
    version ? { precio: version.precioLista, enganche, plazoMeses: meses, modoSeguro, porcentajeSeguroAnual: version.porcentajeSeguroAnual, fechaNacimiento } : null;

  // ---------- Vista previa y comparador de plazos (RF-12) ----------
  const entradaActual = entradaBase(plazoMeses);
  const erroresVista = entradaActual && financiera ? validar(entradaActual, financiera) : [];
  const resumen = entradaActual && financiera && erroresVista.length === 0 ? cotizar(entradaActual, financiera).resumen : null;
  const comparador = plazos.map((meses) => {
    const entrada = entradaBase(meses);
    return { meses, resumen: entrada && financiera ? intentarCotizar(entrada, financiera) : null };
  });

  /** "Mensualidad desde" de una versión: AlejoCredi, 20 % de enganche, plazo más largo permitido, seguro a crédito. */
  function mensualidadDesde(v: VersionCatalogo) {
    if (!financieraCasa) return null;
    const plazoMaximo = plazosPermitidos(financieraCasa, fechaNacimiento).at(-1);
    if (!plazoMaximo) return null;
    const rango = limitesDeEnganche(v, financieraCasa, "CREDITO");
    const engancheReferencia = Math.min(rango.maximo, Math.max(rango.minimo, redondearEnganche(rango.precio * PORCENTAJE_ENGANCHE_SUGERIDO)));
    const r = intentarCotizar(
      { precio: v.precioLista, enganche: engancheReferencia, plazoMeses: plazoMaximo, modoSeguro: "CREDITO", porcentajeSeguroAnual: v.porcentajeSeguroAnual, fechaNacimiento },
      financieraCasa,
    );
    return r ? { pago: r.pagoMes1, plazo: plazoMaximo } : null;
  }
  const desde = version ? mensualidadDesde(version) : null;

  // ---------- Acciones ----------
  const elegirModelo = (clave: string) => {
    setClaveModelo(clave);
    setAutoIdElegido("");
    setEngancheElegido(null);
  };

  /** Al cambiar de categoría se elige el primer auto de esa categoría, para que la tarjeta no muestre uno de otro tipo. */
  const elegirTipo = (tipo: string) => {
    setFiltroTipo(tipo);
    const primero = tipo === TODOS ? modelos[0] : modelos.find((m) => m.tipoVehiculo === tipo);
    if (primero && primero.clave !== claveModelo) elegirModelo(primero.clave);
  };

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!modelo || !version || !financiera || !resumen) return;
    setEnviando(true);
    setErroresServidor([]);
    const seleccion: SeleccionCotizacion = { marca: modelo.marca, modelo: modelo.modelo, autoId: version.id, financieraClave, plazoMeses, enganche, modoSeguro };
    try {
      const respuesta = await fetch("/api/cotizaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoId: version.id, financieraClave, enganche, plazoMeses, modoSeguro }),
      });
      const cuerpo = await respuesta.json();
      if (respuesta.status === 401) return alVencerSesion();
      if (!respuesta.ok) {
        const mensajes: string[] = [
          ...((cuerpo.erroresNegocio as ErrorNegocio[] | undefined)?.map((e) => e.mensaje) ?? []),
          ...Object.values((cuerpo.errores as Record<string, string> | undefined) ?? {}),
        ];
        setErroresServidor(mensajes.length ? mensajes : [cuerpo.mensaje ?? "No pudimos generar tu cotización."]);
        return;
      }
      alCotizar(cuerpo as CotizacionGuardada, seleccion);
    } catch {
      setErroresServidor(["No pudimos conectarnos. Revisa tu internet e inténtalo de nuevo."]);
    } finally {
      setEnviando(false);
    }
  }

  const porcentajeEnganche = limites ? enganche / limites.precio : 0;
  const pagoInicialSeguro = resumen && modoSeguro === "CONTADO" ? resumen.primaSeguroAnual : null;

  return (
    <form onSubmit={enviar}>
      <Contenedor className="pt-8 pb-40 lg:pb-10">
        {/* ---------- Elige tu auto ---------- */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Antetitulo>Paso 2 de 3</Antetitulo>
            <Titulo>¿Qué auto quieres estrenar, {sesion.nombre}?</Titulo>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {tipos.map((tipo) => (
              <Chip key={tipo} seleccionado={filtroTipo === tipo} onClick={() => elegirTipo(tipo)}>{tipo}</Chip>
            ))}
          </div>
        </div>

        {modelo && version && (
          <div className="mt-6 grid gap-7 lg:grid-cols-[1.25fr_1fr]">
            <Tarjeta className="relative min-h-[260px] overflow-hidden bg-[radial-gradient(120%_90%_at_50%_100%,#dfe9f2_0,#f7fafc_60%,#fff_100%)] sm:min-h-[320px]">
              {version.imagenUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={version.imagenUrl} alt={`${modelo.marca} ${modelo.modelo} ${version.version}`} className="absolute inset-0 h-full w-full object-cover object-center" />
                  {/* degradado para que el texto blanco se lea sobre cualquier foto */}
                  <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
                </>
              ) : (
                <IlustracionAuto className="absolute inset-x-6 top-1/2 w-[calc(100%-3rem)] -translate-y-1/2 sm:inset-x-8 sm:w-[calc(100%-4rem)]" />
              )}

              <span className="absolute top-4 right-4 rounded-full bg-white/85 px-2.5 py-1 text-[11.5px] font-medium text-gris backdrop-blur sm:top-5 sm:right-5">
                {version.tipoVehiculo} · {version.anioModelo}
              </span>

              <div className={`absolute inset-x-0 bottom-0 px-6 pb-5 sm:px-8 sm:pb-6 ${version.imagenUrl ? "text-white" : ""}`}>
                <p className={`font-titulo text-[11px] font-semibold tracking-[0.22em] uppercase ${version.imagenUrl ? "text-white/80" : "text-gris"}`}>
                  {modelo.marca}
                </p>
                <p className="mt-0.5 flex min-w-0 items-baseline gap-2 font-titulo">
                  <span className={`truncate text-2xl font-bold tracking-tight sm:text-[28px] ${version.imagenUrl ? "" : "text-azul"}`}>{modelo.modelo}</span>
                  <span className={`truncate text-[14px] font-medium ${version.imagenUrl ? "text-white/80" : "text-gris"}`}>{version.version}</span>
                </p>
              </div>
            </Tarjeta>

            <Tarjeta className="p-6 sm:p-7">
              <Subtitulo>Elige la versión</Subtitulo>
              <div role="radiogroup" aria-label="Versión" className="mt-4 space-y-2.5">
                {modelo.versiones.map((v) => {
                  const activa = v.id === version.id;
                  return (
                    <button key={v.id} type="button" role="radio" aria-checked={activa}
                      onClick={() => { setAutoIdElegido(v.id); setEngancheElegido(null); }}
                      className={`flex w-full items-center justify-between rounded-[14px] border-[1.5px] px-4 py-3.5 text-left transition ${
                        activa ? "border-azul bg-[#f4f8fc] shadow-[inset_0_0_0_1px] shadow-azul" : "border-linea hover:border-gris-claro"
                      }`}>
                      <span className="flex items-center gap-3">
                        <span className={`h-5 w-5 rounded-full border-2 ${activa ? "border-[6px] border-azul" : "border-[#c3ccd6]"}`} />
                        <span className="font-titulo font-bold">{v.version}</span>
                        <span className="hidden text-sm text-gris sm:inline">{v.anioModelo}</span>
                      </span>
                      <span className="cifra shrink-0 pl-3 font-bold">{formatearPesosEnteros(v.precioLista)}</span>
                    </button>
                  );
                })}
              </div>
              {desde && (
                <div className="mt-5 flex items-center justify-between rounded-[14px] bg-turquesa-claro p-4">
                  <div>
                    <p className="text-[13px] text-gris">Mensualidad desde</p>
                    <p className="cifra text-[28px] font-extrabold whitespace-nowrap text-azul">
                      {formatearPesosEnteros(desde.pago)}<span className="text-[15px] font-semibold text-gris"> /mes</span>
                    </p>
                  </div>
                  <p className="text-right text-[12.5px] text-gris">con 20 % de enganche<br />a {desde.plazo} meses</p>
                </div>
              )}
              <p className="mt-3 text-[11.5px] leading-relaxed text-gris-claro">Precio de lista sujeto a cambio sin previo aviso. Mensualidad de referencia con AlejoCredi; arma tu plan abajo.</p>
            </Tarjeta>
          </div>
        )}

        {/* Carrusel de modelos */}
        <div className="-mx-5 mt-6 flex gap-3.5 overflow-x-auto px-5 pb-2 sm:mx-0 sm:px-0">
          {modelosVisibles.map((m) => {
            const activo = m.clave === claveModelo;
            return (
              <button key={m.clave} type="button" aria-pressed={activo} onClick={() => elegirModelo(m.clave)}
                className={`flex w-[172px] shrink-0 flex-col justify-start rounded-2xl border-[1.5px] bg-white p-3 text-left transition ${activo ? "border-azul shadow-[0_0_0_1px] shadow-azul" : "border-linea hover:border-gris-claro"}`}>
                {m.imagenUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.imagenUrl} alt="" className="h-16 w-full rounded-lg object-cover object-center" />
                ) : (
                  <IlustracionAuto className="h-16 w-full" />
                )}
                <p className="mt-1.5 truncate font-titulo text-[15px] font-bold">{m.modelo}</p>
                <p className="text-[12.5px] text-gris">{m.marca} · Desde {formatearPesosEnteros(m.precioDesde)}</p>
              </button>
            );
          })}
        </div>

        {/* ---------- Arma tu plan ---------- */}
        {version && financiera && limites && (
          <>
            <h2 className="mt-12 font-titulo text-2xl font-extrabold tracking-tight sm:text-[28px]">Arma tu plan</h2>
            <div className="mt-5 grid items-start gap-7 lg:grid-cols-[1fr_380px]">
              <Tarjeta className="divide-y divide-linea">
                {/* Financiera (RF-09, RI-05) */}
                <div className="p-6 sm:px-7">
                  <Subtitulo>Financiera</Subtitulo>
                  <Segmentado
                    etiqueta="Financiera"
                    valor={financieraClave}
                    alCambiar={(clave) => { setFinancieraClave(clave); setEngancheElegido(null); }}
                    opciones={financieras.map((f) => ({
                      valor: f.clave,
                      titulo: f.nombre,
                      detalle: `Tasa ${formatearPorcentaje(f.tasaAnual)} · Enganche desde ${formatearPorcentaje(f.engancheMinimo, 0)}`,
                    }))}
                  />
                </div>

                {/* Enganche (RF-08, RI-04) */}
                <div className="p-6 sm:px-7">
                  <div className="flex items-baseline justify-between">
                    <label htmlFor="enganche"><Subtitulo>Enganche</Subtitulo></label>
                    <p>
                      <span className="cifra text-[26px] font-extrabold">{formatearPesosEnteros(enganche)}</span>
                      <span className="font-semibold text-gris"> · {formatearPorcentaje(porcentajeEnganche, 0)}</span>
                    </p>
                  </div>
                  <input type="range" aria-label="Enganche" className="mt-5 h-2 w-full cursor-pointer accent-turquesa"
                    min={limites.minimo} max={limites.maximo} step={PASO_ENGANCHE}
                    value={Math.min(Math.max(enganche, limites.minimo), limites.maximo)}
                    onChange={(e) => setEngancheElegido(Number(e.target.value))} />
                  <div className="mt-2 flex justify-between text-xs text-gris">
                    <span>Mínimo {formatearPesosEnteros(limites.minimo)} ({formatearPorcentaje(financiera.engancheMinimo, 0)})</span>
                    <span>Máximo {formatearPesosEnteros(limites.maximo)}</span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {ATAJOS_ENGANCHE.map((porcentaje) => {
                      const monto = Math.ceil((limites.precio * porcentaje) / PASO_ENGANCHE) * PASO_ENGANCHE;
                      const disponible = monto >= limites.minimo && monto <= limites.maximo;
                      return (
                        <Chip key={porcentaje} seleccionado={enganche === monto} disabled={!disponible}
                          onClick={() => setEngancheElegido(monto)} title={disponible ? undefined : "Fuera del rango permitido"}>
                          {porcentaje * 100} %
                        </Chip>
                      );
                    })}
                    <div className="relative ml-1 w-40">
                      <span className="absolute top-1/2 left-4 -translate-y-1/2 text-sm text-gris">$</span>
                      <input id="enganche" type="number" inputMode="numeric" aria-label="Otro monto de enganche"
                        className="cifra w-full rounded-full border-[1.5px] border-linea py-2 pr-4 pl-8 text-sm font-semibold outline-none focus:border-turquesa focus:shadow-[0_0_0_4px_rgba(20,163,180,0.15)]"
                        min={limites.minimo} step={PASO_ENGANCHE} value={enganche || ""}
                        onChange={(e) => setEngancheElegido(Number(e.target.value))} />
                    </div>
                  </div>
                </div>

                {/* Comparador de plazos (RF-09) */}
                <div className="p-6 sm:px-7">
                  <Subtitulo>Elige tu plazo</Subtitulo>
                  <p className="mt-1 text-[13.5px] text-gris">Mensualidad del primer año, con seguros incluidos.</p>
                  {plazos.length === 0 ? (
                    <p className="mt-3 text-sm text-error">Por tu edad, esta financiera no tiene plazos disponibles.</p>
                  ) : (
                    <div role="radiogroup" aria-label="Plazo" className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
                      {comparador.map(({ meses, resumen: r }) => {
                        const activo = meses === plazoMeses;
                        return (
                          <button key={meses} type="button" role="radio" aria-checked={activo} onClick={() => setPlazoElegido(meses)}
                            className={`relative rounded-2xl border-[1.5px] px-3 py-3.5 text-center transition ${
                              activo ? "border-azul bg-[#f4f8fc] shadow-[inset_0_0_0_1px] shadow-azul" : "border-linea bg-white hover:border-gris-claro"
                            }`}>
                            {meses === PLAZO_SUGERIDO && (
                              <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-ambar px-2.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap text-[#3b2a00]">SUGERIDO</span>
                            )}
                            <span className="block text-[13px] font-semibold text-gris">{meses} meses</span>
                            <span className="cifra mt-1 block text-[19px] font-extrabold">{r ? formatearPesosEnteros(r.pagoMes1) : "—"}</span>
                            <span className="mt-0.5 block text-[11.5px] text-gris">{r ? `Total ${formatearPesosEnteros(r.totalPagar)}` : "No disponible"}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Seguro de auto (RF-10, RI-05) */}
                <div className="p-6 sm:px-7">
                  <Subtitulo>Seguro de auto</Subtitulo>
                  <Segmentado<ModoSeguro>
                    etiqueta="Pago del seguro de auto"
                    valor={modoSeguro}
                    alCambiar={(modo) => { setModoSeguro(modo); setEngancheElegido(null); }}
                    opciones={[
                      { valor: "CREDITO", titulo: "A crédito", detalle: "Se incluye en tus pagos" },
                      { valor: "CONTADO", titulo: "De contado", detalle: "Pagas cada año por separado" },
                    ]}
                  />
                  <p className="mt-3 text-[13px] text-gris">✓ Seguro de vida incluido en todas las mensualidades.</p>
                </div>
              </Tarjeta>

              {/* Resumen siempre visible (RI-06): tarjeta fija en escritorio, hoja inferior en celular */}
              <aside className="lg:sticky lg:top-5">
                <div className="fixed inset-x-0 bottom-0 z-20 rounded-t-[20px] bg-white px-5 pt-3 pb-5 shadow-[0_-6px_24px_rgba(16,24,40,0.12)] lg:static lg:overflow-hidden lg:rounded-[20px] lg:p-0 lg:shadow-[0_1px_2px_rgba(16,24,40,0.04),0_4px_16px_rgba(16,24,40,0.04)]">
                  <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[#d5dbe2] lg:hidden" aria-hidden />
                  <div className="lg:bg-gradient-to-br lg:from-azul lg:via-azul-medio lg:to-[#1b6a86] lg:px-6 lg:py-6 lg:text-white">
                    <div className="flex items-end justify-between lg:block">
                      <div>
                        <p className="text-[12.5px] text-gris lg:text-[13.5px] lg:text-white/75">Tu mensualidad</p>
                        <p className="cifra text-[30px] font-extrabold text-azul lg:text-[46px] lg:text-white" aria-live="polite">
                          {resumen ? formatearPesos(resumen.pagoMes1) : "—"}
                        </p>
                        {resumen && (
                          <p className="hidden text-[13px] text-white/80 lg:block">
                            {plazoMeses} meses{resumen.pagoMes13 && resumen.pagoMes13 !== resumen.pagoMes1 ? ` · desde el Mes 13: ${formatearPesos(resumen.pagoMes13)}` : ""}
                          </p>
                        )}
                      </div>
                      {resumen && (
                        <p className="text-right text-xs text-gris lg:hidden">
                          Pago inicial<br /><b className="cifra text-sm text-tinta">{formatearPesos(resumen.desembolsoInicial)}</b>
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="lg:px-6 lg:py-5">
                    {resumen && (
                      <dl className="hidden text-sm lg:block">
                        <p className="mb-1.5 text-[13px] font-bold tracking-wide text-gris">PAGO INICIAL</p>
                        <div className="flex justify-between py-1.5"><dt className="text-gris">Enganche</dt><dd className="cifra">{formatearPesos(resumen.enganche)}</dd></div>
                        <div className="flex justify-between py-1.5"><dt className="text-gris">Comisión por apertura con IVA</dt><dd className="cifra">{formatearPesos(resumen.comisionConIva)}</dd></div>
                        <div className="flex justify-between py-1.5"><dt className="text-gris">Seguro de auto</dt><dd className="cifra">{pagoInicialSeguro ? formatearPesos(pagoInicialSeguro) : "Financiado"}</dd></div>
                        <div className="mt-1.5 flex justify-between border-t border-linea pt-3 text-[15px] font-bold"><dt>Pago inicial total</dt><dd className="cifra">{formatearPesos(resumen.desembolsoInicial)}</dd></div>
                        <div className="mt-2 flex justify-between py-1.5"><dt className="text-gris">Monto financiado</dt><dd className="cifra">{formatearPesos(resumen.montoFinanciado)}</dd></div>
                        <div className="flex justify-between py-1.5"><dt className="text-gris">Total a pagar</dt><dd className="cifra">{formatearPesos(resumen.totalPagar)}</dd></div>
                      </dl>
                    )}
                    {erroresVista.map((e) => (
                      <p key={e.codigo} className="mt-2 text-sm text-error" role="alert">{e.mensaje}</p>
                    ))}
                    {erroresServidor.map((mensaje) => (
                      <p key={mensaje} className="mt-2 text-sm text-error" role="alert">{mensaje}</p>
                    ))}
                    <button type="submit" disabled={!resumen || enviando} className={`${claseBotonPrincipal} mt-3 w-full lg:mt-4`}>
                      {enviando ? "Calculando…" : "Ver mi cotización completa"}
                    </button>
                    {resumen && (
                      <p className="mt-3 hidden text-[11.5px] leading-relaxed text-gris-claro lg:block">
                        <b className="text-gris">CAT PROMEDIO {formatearPorcentaje(resumen.cat)} sin IVA.</b> Para fines informativos y de comparación. Tasa fija anual {formatearPorcentaje(resumen.tasaAnual)} sin IVA. Sujeto a aprobación de crédito.
                      </p>
                    )}
                  </div>
                </div>
              </aside>
            </div>
          </>
        )}
      </Contenedor>
    </form>
  );
}
