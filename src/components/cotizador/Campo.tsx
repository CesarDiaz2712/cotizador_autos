// Campo con la etiqueta dentro del recuadro y el error debajo (RI-03, RNF-06)
import type { ReactNode } from "react";

export function Campo({
  id,
  etiqueta,
  error,
  ayuda,
  children,
}: {
  id: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div
        className={`rounded-[14px] border-[1.5px] bg-white px-4 pt-2.5 pb-1.5 transition focus-within:border-turquesa focus-within:shadow-[0_0_0_4px_rgba(20,163,180,0.15)] ${
          error ? "border-error" : "border-linea"
        }`}
      >
        <label htmlFor={id} className="block text-xs font-medium text-gris">
          {etiqueta}
        </label>
        {children}
      </div>
      {ayuda && !error && <p className="mt-1.5 px-0.5 text-xs text-gris">{ayuda}</p>}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 px-0.5 text-xs text-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** El borde lo pone el recuadro de Campo; el control va limpio dentro. */
export const claseEntrada = "w-full bg-transparent pt-0.5 pb-1 text-base font-medium outline-none placeholder:font-normal placeholder:text-gris-claro";
