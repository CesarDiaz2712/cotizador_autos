// Barra superior con el logotipo de AlejoCredi
import Link from "next/link";

export function Encabezado() {
  return (
    <header className="border-b border-linea bg-white">
      <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between px-5 sm:px-12">
        <Link href="/" className="flex items-center gap-2.5" aria-label="AlejoCredi, inicio">
          <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-gradient-to-br from-azul to-turquesa font-titulo text-base font-extrabold text-white">
            A
          </span>
          <span className="font-titulo text-xl font-extrabold tracking-tight text-azul">AlejoCredi</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm font-medium text-gris">
          <Link href="/" className="hidden font-semibold text-tinta sm:inline">Cotizador</Link>
          <Link href="/aviso-de-privacidad" className="hover:text-tinta">Aviso de privacidad</Link>
        </nav>
      </div>
    </header>
  );
}
