/**
 * Las dos pestañas IDA / VUELTA con sus cuatro direcciones.
 *
 * EL ESTADO DE CADA SENTIDO VIVE SEPARADO, NO EN LOS INPUTS
 *
 * Un solo par de campos repintado al cambiar de pestaña es exactamente lo que
 * hizo que BUG-016 pasara inadvertido en autowebapp. Aquí cada sentido tiene su
 * propio objeto en el estado del formulario, y al cambiar de pestaña se aplica
 * `proponerVuelta`, que hereda CRUZADO: una vuelta es la ida invertida.
 */
import { SENTIDOS, campoDireccion } from "../../compartido/constantes.js";
import CampoDireccion from "./CampoDireccion.jsx";

export default function BloqueTramos({
  tramos,
  sentidoActivo,
  alCambiarSentido,
  alCambiarDireccion,
  claveGoogleMaps,
  errores,
}) {
  const tramo = tramos[sentidoActivo] ?? {};

  return (
    <fieldset className="bloque-tramos">
      <legend>Direcciones</legend>

      <div className="pestanas" role="tablist" aria-label="Sentido del viaje">
        {SENTIDOS.map((sentido) => (
          <button
            key={sentido}
            type="button"
            role="tab"
            aria-selected={sentido === sentidoActivo}
            className={sentido === sentidoActivo ? "pestana activa" : "pestana"}
            onClick={() => alCambiarSentido(sentido)}
          >
            {sentido}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-label={`Direcciones de ${sentidoActivo}`}>
        <CampoDireccion
          key={`${sentidoActivo}-origen`}
          etiqueta="Dirección de origen"
          identificador={`${sentidoActivo.toLowerCase()}-origen`}
          claveGoogleMaps={claveGoogleMaps}
          valor={tramo.origen}
          alCambiar={(direccion) => alCambiarDireccion(sentidoActivo, "origen", direccion)}
          error={errores[campoDireccion(sentidoActivo, "origen")]}
        />

        <CampoDireccion
          key={`${sentidoActivo}-destino`}
          etiqueta="Dirección de destino"
          identificador={`${sentidoActivo.toLowerCase()}-destino`}
          claveGoogleMaps={claveGoogleMaps}
          valor={tramo.destino}
          alCambiar={(direccion) => alCambiarDireccion(sentidoActivo, "destino", direccion)}
          error={errores[campoDireccion(sentidoActivo, "destino")]}
        />
      </div>

      <p className="nota">
        Solo se aceptan direcciones con número de calle, elegidas de la lista de
        sugerencias.
      </p>
    </fieldset>
  );
}
