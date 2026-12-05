// Piezas visuales compartidas del cotizador
import type { ButtonHTMLAttributes, ReactNode } from "react";

export const claseBotonPrincipal =
  "inline-flex h-[52px] items-center justify-center gap-2 rounded-[14px] bg-turquesa px-7 font-titulo text-base font-bold text-white shadow-[0_6px_16px_rgba(20,163,180,0.35)] transition hover:bg-turquesa-oscuro disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none";
export const claseBotonSecundario =
  "inline-flex h-[52px] items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-linea bg-white px-7 font-titulo text-base font-bold text-azul transition hover:border-azul";
export const claseBotonOscuro =
  "inline-flex h-[52px] items-center justify-center gap-2 rounded-[14px] bg-azul px-7 font-titulo text-base font-bold text-white transition hover:bg-azul-medio disabled:opacity-60";

export function Tarjeta({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[20px] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_4px_16px_rgba(16,24,40,0.04)] ${className}`}>
      {children}
    </section>
  );
}

/** Texto pequeño en mayúsculas sobre los títulos ("PASO 2 DE 3"). */
export function Antetitulo({ children }: { children: ReactNode }) {
  return <p className="text-xs font-bold tracking-[0.12em] text-turquesa uppercase">{children}</p>;
}

export function Titulo({ children }: { children: ReactNode }) {
  return <h1 className="mt-1.5 font-titulo text-[26px] font-extrabold tracking-tight sm:text-[32px]">{children}</h1>;
}

export function Subtitulo({ children }: { children: ReactNode }) {
  return <h2 className="font-titulo text-[17px] font-bold">{children}</h2>;
}

/** Chip redondo: atajos de enganche y filtros. */
export function Chip({
  seleccionado,
  children,
  ...props
}: { seleccionado: boolean; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={seleccionado}
      className={`shrink-0 rounded-full border-[1.5px] px-4 py-2 text-sm font-semibold transition ${
        seleccionado ? "border-azul bg-azul text-white" : "border-linea bg-white text-tinta hover:border-gris-claro"
      }`}
      {...props}
    >
      {children}
    </button>
  );
}

/** Control segmentado: financiera y modo de seguro. */
export function Segmentado<T extends string>({
  opciones,
  valor,
  alCambiar,
  etiqueta,
}: {
  opciones: { valor: T; titulo: string; detalle?: string }[];
  valor: T;
  alCambiar: (valor: T) => void;
  etiqueta: string;
}) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className="mt-3.5 flex gap-1 rounded-[14px] bg-fondo p-1 sm:inline-flex">
      {opciones.map((opcion) => {
        const activo = opcion.valor === valor;
        return (
          <button
            key={opcion.valor}
            type="button"
            role="radio"
            aria-checked={activo}
            onClick={() => alCambiar(opcion.valor)}
            className={`flex-1 rounded-[11px] px-4 py-3 text-left text-sm font-semibold transition sm:min-w-[190px] ${
              activo ? "bg-white text-tinta shadow-[0_1px_3px_rgba(16,24,40,0.12)]" : "text-gris hover:text-tinta"
            }`}
          >
            {opcion.titulo}
            {opcion.detalle && <span className="mt-0.5 block text-xs font-medium text-gris">{opcion.detalle}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Contenedor centrado de 1180 px como el resto del sitio. */
export function Contenedor({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1180px] px-5 sm:px-12 ${className}`}>{children}</div>;
}
