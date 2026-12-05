import { Cotizador } from "@/components/cotizador/Cotizador";
import { Encabezado } from "@/components/Encabezado";
import { EMPRESA } from "@/lib/empresa";

export default function Inicio() {
  return (
    <>
      <Encabezado />
      <Cotizador />
      <footer className="mx-auto w-full max-w-[1180px] px-5 py-8 text-xs text-gris-claro sm:px-12">
        {EMPRESA.razonSocial} · {EMPRESA.telefono}
      </footer>
    </>
  );
}
