"use client";
// Paso 1 · Tus datos (RF-01 a RF-04, RI-02, RI-03)
import { useRef, useState, type FormEvent } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { esquemaLead, erroresPorCampo } from "@/lib/validaciones";
import { ESTADOS_MX } from "@/lib/estados";
import { Campo, claseEntrada } from "./Campo";
import { IlustracionAuto } from "./IlustracionAuto";
import { Antetitulo, claseBotonPrincipal, Contenedor, Tarjeta, Titulo } from "./ui";
import type { SesionActiva } from "./tipos";

const CLAVE_SITIO_TURNSTILE = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

interface Formulario {
  nombre: string;
  apellidos: string;
  fechaNacimiento: string;
  celular: string;
  correo: string;
  estado: string;
  aceptaAviso: boolean;
  aceptaPromociones: boolean;
}

const FORMULARIO_VACIO: Formulario = {
  nombre: "",
  apellidos: "",
  fechaNacimiento: "",
  celular: "",
  correo: "",
  estado: "",
  aceptaAviso: false,
  aceptaPromociones: false,
};

const BENEFICIOS = ["Mensualidad al instante", "Compara AlejoCredi y BBVA", "Tabla de pagos y PDF", "Sin costo y sin consultar buró"];

function leerUtm() {
  const parametros = new URLSearchParams(window.location.search);
  return {
    utmSource: parametros.get("utm_source") ?? undefined,
    utmMedium: parametros.get("utm_medium") ?? undefined,
    utmCampaign: parametros.get("utm_campaign") ?? undefined,
  };
}

function Casilla({ marcada, onChange, children, error }: { marcada: boolean; onChange: (v: boolean) => void; children: React.ReactNode; error?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
      <input type="checkbox" className="peer sr-only" checked={marcada} onChange={(e) => onChange(e.target.checked)} aria-invalid={error || undefined} />
      <span
        aria-hidden
        className={`mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[7px] border-2 text-[13px] text-white transition peer-focus-visible:ring-4 peer-focus-visible:ring-turquesa/20 ${
          marcada ? "border-azul bg-azul" : error ? "border-error" : "border-[#c3ccd6]"
        }`}
      >
        {marcada && "✓"}
      </span>
      <span>{children}</span>
    </label>
  );
}

export function PasoContacto({ alContinuar }: { alContinuar: (sesion: SesionActiva) => void }) {
  const [formulario, setFormulario] = useState<Formulario>(FORMULARIO_VACIO);
  const [tokenCaptcha, setTokenCaptcha] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [mensajeGeneral, setMensajeGeneral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const captcha = useRef<TurnstileInstance>(undefined);

  const actualizar = <K extends keyof Formulario>(campo: K, valor: Formulario[K]) => {
    setFormulario((anterior) => ({ ...anterior, [campo]: valor }));
    setErrores((anteriores) => ({ ...anteriores, [campo]: "" }));
  };

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setMensajeGeneral("");
    const datos = { ...formulario, turnstileToken: tokenCaptcha, ...leerUtm() };

    // Misma validación que el servidor, para mostrar errores al instante (RF-03)
    const validacion = esquemaLead.safeParse(datos);
    if (!validacion.success) {
      setErrores(erroresPorCampo(validacion.error));
      return;
    }

    setEnviando(true);
    try {
      const respuesta = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos),
      });
      const cuerpo = await respuesta.json();
      if (respuesta.ok) {
        alContinuar({ nombre: cuerpo.nombre, fechaNacimiento: formulario.fechaNacimiento });
        return;
      }
      if (cuerpo.errores) setErrores(cuerpo.errores);
      setMensajeGeneral(cuerpo.mensaje ?? "Revisa los datos marcados.");
      captcha.current?.reset();
      setTokenCaptcha("");
    } catch {
      setMensajeGeneral("No pudimos conectarnos. Revisa tu internet e inténtalo de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  const propiedadesError = (campo: string) =>
    errores[campo] ? { "aria-invalid": true, "aria-describedby": `${campo}-error` } : {};

  return (
    <Contenedor className="py-8">
      <div className="grid items-start gap-7 lg:grid-cols-[360px_1fr]">
        {/* Panel de beneficios */}
        <Tarjeta className="hidden overflow-hidden lg:block">
          <div className="bg-[radial-gradient(120%_90%_at_50%_100%,#dfe9f2_0,#f7fafc_60%,#fff_100%)] px-6 pt-6">
            <p className="text-xs font-bold tracking-[0.12em] text-gris uppercase">Cotizador AlejoCredi</p>
            <p className="mt-1 font-titulo text-2xl font-extrabold tracking-tight text-azul">Estrena tu auto con un plan a tu medida</p>
            <IlustracionAuto className="mt-4 w-full" />
          </div>
          <ul className="space-y-3 p-6 text-sm">
            {BENEFICIOS.map((beneficio) => (
              <li key={beneficio} className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-turquesa-claro text-xs font-bold text-turquesa-oscuro">✓</span>
                {beneficio}
              </li>
            ))}
          </ul>
        </Tarjeta>

        {/* Formulario */}
        <Tarjeta className="p-6 sm:px-9 sm:py-8">
          <form onSubmit={enviar} noValidate>
            <Antetitulo>Paso 1 de 3</Antetitulo>
            <Titulo>Cotiza tu auto en minutos</Titulo>
            <p className="mt-1.5 text-gris">Con tus datos calculamos tu plan y un asesor de AlejoCredi puede darte seguimiento. Toma menos de un minuto.</p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Campo id="nombre" etiqueta="Nombre(s)" error={errores.nombre}>
                <input id="nombre" autoComplete="given-name" className={claseEntrada}
                  value={formulario.nombre} onChange={(e) => actualizar("nombre", e.target.value)} {...propiedadesError("nombre")} />
              </Campo>
              <Campo id="apellidos" etiqueta="Apellidos" error={errores.apellidos}>
                <input id="apellidos" autoComplete="family-name" className={claseEntrada}
                  value={formulario.apellidos} onChange={(e) => actualizar("apellidos", e.target.value)} {...propiedadesError("apellidos")} />
              </Campo>
              <Campo id="fechaNacimiento" etiqueta="Fecha de nacimiento" error={errores.fechaNacimiento} ayuda="Debes tener al menos 18 años.">
                <input id="fechaNacimiento" type="date" autoComplete="bday" className={claseEntrada}
                  value={formulario.fechaNacimiento} onChange={(e) => actualizar("fechaNacimiento", e.target.value)} {...propiedadesError("fechaNacimiento")} />
              </Campo>
              <Campo id="celular" etiqueta="Celular" error={errores.celular} ayuda="10 dígitos.">
                <input id="celular" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14} className={claseEntrada}
                  value={formulario.celular} onChange={(e) => actualizar("celular", e.target.value)} {...propiedadesError("celular")} />
              </Campo>
              <Campo id="correo" etiqueta="Correo electrónico" error={errores.correo}>
                <input id="correo" type="email" autoComplete="email" className={claseEntrada}
                  value={formulario.correo} onChange={(e) => actualizar("correo", e.target.value)} {...propiedadesError("correo")} />
              </Campo>
              <Campo id="estado" etiqueta="Estado de residencia" error={errores.estado}>
                <select id="estado" className={`${claseEntrada} cursor-pointer`}
                  value={formulario.estado} onChange={(e) => actualizar("estado", e.target.value)} {...propiedadesError("estado")}>
                  <option value="">Selecciona tu estado</option>
                  {ESTADOS_MX.map((estado) => (
                    <option key={estado} value={estado}>{estado}</option>
                  ))}
                </select>
              </Campo>
            </div>

            <div className="mt-6 space-y-3.5">
              <Casilla marcada={formulario.aceptaAviso} onChange={(v) => actualizar("aceptaAviso", v)} error={!!errores.aceptaAviso}>
                He leído y acepto el{" "}
                <a href="/aviso-de-privacidad" target="_blank" rel="noopener" className="font-semibold text-azul underline">
                  Aviso de privacidad
                </a>{" "}
                y autorizo el tratamiento de mis datos para recibir mi cotización.
              </Casilla>
              {errores.aceptaAviso && <p id="aceptaAviso-error" className="text-xs text-error" role="alert">{errores.aceptaAviso}</p>}
              <Casilla marcada={formulario.aceptaPromociones} onChange={(v) => actualizar("aceptaPromociones", v)}>
                <span className="text-gris">Acepto recibir promociones y ofertas de AlejoCredi.</span>
              </Casilla>
            </div>

            <div className="mt-5">
              <Turnstile
                ref={captcha}
                siteKey={CLAVE_SITIO_TURNSTILE}
                options={{ language: "es", theme: "light" }}
                onSuccess={(token) => {
                  setTokenCaptcha(token);
                  setErrores((anteriores) => ({ ...anteriores, turnstileToken: "" }));
                }}
                onExpire={() => setTokenCaptcha("")}
              />
              {errores.turnstileToken && <p className="mt-1 text-xs text-error" role="alert">{errores.turnstileToken}</p>}
            </div>

            {mensajeGeneral && (
              <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-error" role="alert">{mensajeGeneral}</p>
            )}

            <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <button type="submit" disabled={enviando} className={`${claseBotonPrincipal} w-full sm:w-auto sm:min-w-[280px]`}>
                {enviando ? "Guardando…" : "Continuar a mi cotización →"}
              </button>
              <span className="text-[13px] text-gris">🔒 Tus datos están protegidos</span>
            </div>
          </form>
        </Tarjeta>
      </div>
    </Contenedor>
  );
}
