/**
 * Campo de dirección con autocompletado de Google Places.
 *
 * DOS COMPORTAMIENTOS QUE NO SON OBVIOS
 *
 * 1. SUGERENCIAS RESTRINGIDAS A DIRECCIONES EXACTAS (`street_address`). Es lo
 *    que autowebapp señaliza con `data-strict-address="true"`. Reduce el
 *    problema de la numeración, pero no lo cierra: el operador puede pegar
 *    texto y una sugerencia exacta puede no traer número. Por eso además se
 *    valida en el servidor.
 *
 * 2. ESCRITO PERO NO SELECCIONADO. Si el texto deja de coincidir con la última
 *    dirección confirmada, se descarta la coordenada. El caso que evita es el
 *    peor de todos: guardar un texto que dice una cosa y una coordenada que
 *    apunta a otra, sin que nada se vea roto.
 *
 * EL INPUT ES CONTROLADO, Y EL COMPONENTE SE REMONTA POR CAMPO
 *
 * El SDK de Google ata su `Autocomplete` a un NODO del DOM concreto. Si ese nodo
 * se reemplaza -por ejemplo forzando un `key` en el input para refrescar un
 * `defaultValue`- el autocompletado queda atado a un nodo muerto y deja de
 * emitir, sin ningún error visible. Por eso el input es controlado y su nodo es
 * estable.
 *
 * Por el mismo motivo `BloqueTramos` le pasa un `key` con el identificador del
 * campo: al cambiar de pestaña, este componente pasa a representar OTRO campo, y
 * sin remontar se arrastraría el texto confirmado de la ida a la vuelta.
 */
import { useEffect, useRef, useState } from "react";

import { cargarGoogleMaps, direccionDesdeLugar } from "../lib/google-maps.js";

export default function CampoDireccion({
  etiqueta,
  identificador,
  claveGoogleMaps,
  valor,
  alCambiar,
  error,
}) {
  const referenciaInput = useRef(null);
  const [autocompletadoListo, setAutocompletadoListo] = useState(false);
  const [falloElSdk, setFalloElSdk] = useState(false);

  // El valor confirmado se guarda en una ref y no en el estado: se consulta
  // desde el listener del SDK, que no se vuelve a atar en cada render.
  const textoConfirmado = useRef(valor?.direccion ?? "");
  const alCambiarRef = useRef(alCambiar);
  alCambiarRef.current = alCambiar;

  useEffect(() => {
    let cancelado = false;

    cargarGoogleMaps(claveGoogleMaps)
      .then((maps) => {
        if (cancelado || !referenciaInput.current) return;

        const autocompletado = new maps.places.Autocomplete(referenciaInput.current, {
          componentRestrictions: { country: "cl" },
          fields: ["formatted_address", "geometry", "address_components"],
          types: ["street_address"],
        });

        autocompletado.addListener("place_changed", () => {
          const direccion = direccionDesdeLugar(autocompletado.getPlace());
          if (!direccion) return;

          textoConfirmado.current = direccion.direccion;
          alCambiarRef.current(direccion);
        });

        setAutocompletadoListo(true);
      })
      .catch(() => {
        if (!cancelado) setFalloElSdk(true);
      });

    return () => {
      cancelado = true;
    };
  }, [claveGoogleMaps]);

  function alEscribir(evento) {
    const texto = evento.target.value;

    // Si el texto ya no corresponde a la dirección confirmada, la coordenada
    // que teníamos dejó de ser válida.
    if (texto !== textoConfirmado.current) {
      alCambiar(texto.trim() === "" ? null : { direccion: texto });
    }
  }

  /**
   * Borrar deja el campo como recién montado: sin texto y sin coordenada.
   *
   * Limpiar solo el texto sería peor que no tener el botón: quedaría una
   * coordenada huérfana de una dirección que ya no se ve en pantalla.
   *
   * El foco vuelve al campo porque quien borra es para escribir de nuevo, y en
   * una jornada de captura ese clic extra se paga una y otra vez.
   */
  function alBorrar() {
    textoConfirmado.current = "";
    alCambiar(null);
    referenciaInput.current?.focus();
  }

  const sinNumeracion = valor?.tieneNumeracion === false;
  const hayTexto = (valor?.direccion ?? "") !== "";

  return (
    <div className="campo">
      <label htmlFor={identificador}>{etiqueta}</label>

      <div className="campo-con-borrar">
        <input
          id={identificador}
          ref={referenciaInput}
          type="text"
          autoComplete="off"
          value={valor?.direccion ?? ""}
          onChange={alEscribir}
          aria-invalid={Boolean(error) || sinNumeracion}
          aria-describedby={error ? `${identificador}-error` : undefined}
          placeholder="Calle y número"
        />

        {/* Siempre presente, deshabilitado cuando no hay nada que borrar: un
            botón que aparece y desaparece mueve el resto del formulario y se
            falla el clic. */}
        <button
          type="button"
          className="borrar"
          onClick={alBorrar}
          disabled={!hayTexto}
          aria-label={`Borrar ${etiqueta.toLowerCase()}`}
          title={`Borrar ${etiqueta.toLowerCase()}`}
        >
          Borrar
        </button>
      </div>

      {falloElSdk && (
        <p className="aviso" role="status">
          El autocompletado de direcciones no está disponible. Revisa la conexión
          y la clave de Google Maps: sin él no se puede guardar el perfil.
        </p>
      )}

      {!falloElSdk && !autocompletadoListo && (
        <p className="aviso-suave">Cargando autocompletado…</p>
      )}

      {error && (
        <p className="error" id={`${identificador}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
