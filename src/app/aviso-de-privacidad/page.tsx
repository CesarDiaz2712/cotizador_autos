// Aviso de privacidad integral (ERS Anexo A, RS-01, RS-02)
import Link from "next/link";
import type { Metadata } from "next";
import { EMPRESA } from "@/lib/empresa";
import { Encabezado } from "@/components/Encabezado";

export const metadata: Metadata = { title: "Aviso de privacidad | AlejoCredi" };

export default function AvisoDePrivacidad() {
  return (
    <>
      <Encabezado />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        <Link
          href="/"
          className="text-sm font-semibold text-azul"
        >
          ← Volver al cotizador
        </Link>
        <h1 className="mt-6 font-titulo text-3xl font-extrabold tracking-tight">
          Aviso de privacidad integral
        </h1>
        <div className="mt-6 space-y-4 text-sm leading-relaxed text-tinta [&_h2]:mt-6 [&_h2]:font-titulo [&_h2]:font-bold [&_h2]:text-azul">
          <h2>Responsable</h2>
          <p>
            {EMPRESA.razonSocial}, con domicilio en {EMPRESA.domicilio}, es
            responsable del tratamiento de sus datos personales.
          </p>
          <h2>Datos que recabamos</h2>
          <p>
            Nombre y apellidos, fecha de nacimiento, teléfono celular, correo
            electrónico, estado de residencia, el vehículo de su interés y las
            condiciones de crédito que cotice. De forma automática registramos
            su dirección IP, la fecha y hora de su consentimiento y la página de
            origen. No recabamos datos personales sensibles.
          </p>
          <h2>Finalidades necesarias</h2>
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              Generar y entregarle la cotización de crédito automotriz que
              solicita.
            </li>
            <li>
              Contactarle para dar seguimiento a su cotización y, si usted lo
              decide, iniciar una solicitud de crédito.
            </li>
            <li>
              Conservar evidencia de la cotización emitida y de su
              consentimiento.
            </li>
          </ol>
          <h2>Finalidades adicionales</h2>
          <p>
            Enviarle promociones y ofertas de vehículos y créditos, y aplicar
            encuestas de calidad. Si no desea que sus datos se usen para estas
            finalidades, desmarque la casilla correspondiente en el formulario o
            escriba a {EMPRESA.correo}. Su negativa no afecta la cotización.
          </p>
          <h2>Transferencias</h2>
          <p>
            Sus datos pueden compartirse con: (a) BBVA, como institución
            financiera aliada, cuando usted elija esa opción de crédito, para
            que le presente su oferta; (b) la aseguradora, para cotizar los
            seguros de auto y de vida. También los tratan proveedores que nos
            dan servicios de tecnología, correo y hospedaje, bajo contrato y
            solo por nuestra cuenta.
          </p>
          <h2>Derechos ARCO y revocación</h2>
          <p>
            Usted puede acceder, rectificar, cancelar u oponerse al tratamiento
            de sus datos, así como revocar su consentimiento, enviando su
            solicitud a {EMPRESA.correo} con: nombre, medio para responderle,
            documento que acredite su identidad (o la de su representante),
            descripción de los datos y del derecho que ejerce. Responderemos en
            un plazo máximo de 20 días hábiles.
          </p>
          <h2>Limitar el uso de sus datos</h2>
          <p>
            Además de lo anterior, puede inscribirse en el Registro Público para
            Evitar Publicidad (REPEP) de la PROFECO.
          </p>
          <h2>Cookies y tecnologías similares</h2>
          <p>
            El sitio usa cookies necesarias para mantener su sesión de
            cotización y, con su consentimiento, cookies de medición. Puede
            deshabilitarlas desde su navegador.
          </p>
          <h2>Cambios al aviso</h2>
          <p>
            Cualquier cambio se publicará en {EMPRESA.urlAvisoPrivacidad}.
            Última actualización: [fecha].
          </p>
          <h2>Autoridad</h2>
          <p>
            Si considera que su derecho a la protección de datos fue vulnerado,
            puede acudir a la Secretaría Anticorrupción y Buen Gobierno.
          </p>
        </div>
      </main>
    </>
  );
}
