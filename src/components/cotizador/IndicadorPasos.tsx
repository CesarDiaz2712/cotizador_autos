// Avance de los tres pasos (RI-01)
import { Contenedor } from "./ui";

const PASOS = ["Tus datos", "Elige tu auto y plan", "Tu cotización"] as const;

export function IndicadorPasos({ pasoActual }: { pasoActual: 1 | 2 | 3 }) {
  return (
    <div className="border-b border-linea bg-white">
      <Contenedor>
        {/* Celular: texto y barra de progreso */}
        <div className="py-3 sm:hidden">
          <div className="flex justify-between text-[13px]">
            <b>{pasoActual}. {PASOS[pasoActual - 1]}</b>
            <span className="text-gris">Paso {pasoActual} de 3</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-linea">
            <div className="h-1.5 rounded-full bg-gradient-to-r from-azul-medio to-turquesa transition-all" style={{ width: `${(pasoActual / 3) * 100}%` }} />
          </div>
        </div>
        {/* Escritorio: círculos y líneas */}
        <ol className="hidden items-center py-3.5 sm:flex" aria-label="Avance de la cotización">
          {PASOS.map((nombre, indice) => {
            const numero = indice + 1;
            const hecho = numero < pasoActual;
            const actual = numero === pasoActual;
            return (
              <li key={nombre} className="flex items-center" aria-current={actual ? "step" : undefined}>
                <span className={`flex items-center gap-2.5 text-sm font-semibold ${hecho || actual ? "text-tinta" : "text-gris-claro"}`}>
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 font-titulo text-[13px] ${
                      hecho ? "border-turquesa bg-turquesa text-white" : actual ? "border-azul bg-azul text-white" : "border-[#cfd6de]"
                    }`}
                  >
                    {hecho ? "✓" : numero}
                  </span>
                  {nombre}
                </span>
                {numero < PASOS.length && <span className={`mx-4 h-0.5 w-28 ${hecho ? "bg-turquesa" : "bg-linea"}`} aria-hidden />}
              </li>
            );
          })}
        </ol>
      </Contenedor>
    </div>
  );
}
