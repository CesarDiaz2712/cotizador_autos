"use client";
// Asistente de tres pasos: Tus datos → Elige tu auto y plan → Tu cotización (RI-01)
import { useEffect, useState } from "react";
import { IndicadorPasos } from "./IndicadorPasos";
import { PasoContacto } from "./PasoContacto";
import { PasoCotizacion } from "./PasoCotizacion";
import { PasoResultado } from "./PasoResultado";
import { Contenedor } from "./ui";
import type { CotizacionGuardada, FinancieraPublica, MarcaCatalogo, SeleccionCotizacion, SesionActiva } from "./tipos";

type Estado =
  | { paso: "cargando" }
  | { paso: 1 }
  | { paso: 2; sesion: SesionActiva }
  | { paso: 3; sesion: SesionActiva; cotizacion: CotizacionGuardada };

/** Bloques grises animados mientras carga. */
function Esqueleto() {
  return (
    <Contenedor className="animate-pulse py-8" aria-label="Cargando">
      <div className="h-3 w-24 rounded bg-linea" />
      <div className="mt-3 h-8 w-80 max-w-full rounded-lg bg-linea" />
      <div className="mt-6 grid gap-7 lg:grid-cols-[1.25fr_1fr]">
        <div className="h-80 rounded-[20px] bg-white" />
        <div className="h-80 rounded-[20px] bg-white" />
      </div>
    </Contenedor>
  );
}

export function Cotizador() {
  const [estado, setEstado] = useState<Estado>({ paso: "cargando" });
  const [catalogo, setCatalogo] = useState<MarcaCatalogo[]>([]);
  const [financieras, setFinancieras] = useState<FinancieraPublica[]>([]);
  const [seleccion, setSeleccion] = useState<SeleccionCotizacion | null>(null);
  const [errorCarga, setErrorCarga] = useState("");

  // Al entrar: si hay sesión vigente, salta al paso 2 sin recapturar datos (RF-17)
  useEffect(() => {
    let cancelado = false;
    fetch("/api/sesion")
      .then((r) => r.json())
      .then((s) => {
        if (cancelado) return;
        setEstado(s.activa ? { paso: 2, sesion: { nombre: s.nombre, fechaNacimiento: s.fechaNacimiento } } : { paso: 1 });
      })
      .catch(() => !cancelado && setEstado({ paso: 1 }));
    return () => {
      cancelado = true;
    };
  }, []);

  // Catálogo y condiciones: se cargan una vez, al llegar al paso 2
  const necesitaDatos = estado.paso === 2 && catalogo.length === 0;
  useEffect(() => {
    if (!necesitaDatos) return;
    Promise.all([fetch("/api/catalogo").then((r) => r.json()), fetch("/api/parametros").then((r) => r.json())])
      .then(([c, p]) => {
        setCatalogo(c.marcas ?? []);
        setFinancieras(p.financieras ?? []);
      })
      .catch(() => setErrorCarga("No pudimos cargar el catálogo. Recarga la página para intentarlo de nuevo."));
  }, [necesitaDatos]);

  const volverAlInicio = () => {
    setSeleccion(null);
    setEstado({ paso: 1 });
  };
  const subir = () => window.scrollTo({ top: 0, behavior: "smooth" });

  if (estado.paso === "cargando") return <Esqueleto />;

  return (
    <main className="flex-1">
      <IndicadorPasos pasoActual={estado.paso} />

      {estado.paso === 1 && <PasoContacto alContinuar={(sesion) => { setEstado({ paso: 2, sesion }); subir(); }} />}

      {estado.paso === 2 &&
        (errorCarga ? (
          <Contenedor className="py-8">
            <p className="rounded-xl bg-red-50 px-4 py-3 text-error" role="alert">{errorCarga}</p>
          </Contenedor>
        ) : catalogo.length === 0 ? (
          <Esqueleto />
        ) : (
          <PasoCotizacion
            sesion={estado.sesion}
            catalogo={catalogo}
            financieras={financieras}
            seleccionInicial={seleccion}
            alVencerSesion={volverAlInicio}
            alCotizar={(cotizacion, nuevaSeleccion) => {
              setSeleccion(nuevaSeleccion);
              setEstado({ paso: 3, sesion: estado.sesion, cotizacion });
              subir();
            }}
          />
        ))}

      {estado.paso === 3 && (
        <PasoResultado
          cotizacion={estado.cotizacion}
          alVencerSesion={volverAlInicio}
          alRecotizar={() => { setEstado({ paso: 2, sesion: estado.sesion }); subir(); }}
        />
      )}
    </main>
  );
}
