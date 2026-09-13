/**
 * Estado de los dos sentidos de un perfil.
 *
 * La herencia cruzada IDA → VUELTA se aplica al CAMBIAR de pestaña y solo si la
 * vuelta está vacía, que es el contrato de `proponerVuelta`. Hacerlo en el
 * cambio de pestaña y no en cada tecleo evita pisar una vuelta a medio escribir.
 */
import { useState, useCallback } from "react";

import { proponerVuelta, TRAMO_VACIO } from "../../compartido/tramos.js";

const TRAMOS_INICIALES = {
  IDA: { ...TRAMO_VACIO },
  VUELTA: { ...TRAMO_VACIO },
};

export function usarTramos() {
  const [tramos, setTramos] = useState(TRAMOS_INICIALES);
  const [sentidoActivo, setSentidoActivo] = useState("IDA");

  const cambiarSentido = useCallback((sentido) => {
    if (sentido === "VUELTA") {
      setTramos((actuales) => ({
        ...actuales,
        VUELTA: proponerVuelta(actuales.IDA, actuales.VUELTA),
      }));
    }
    setSentidoActivo(sentido);
  }, []);

  const cambiarDireccion = useCallback((sentido, extremo, direccion) => {
    setTramos((actuales) => ({
      ...actuales,
      [sentido]: { ...actuales[sentido], [extremo]: direccion },
    }));
  }, []);

  const reiniciar = useCallback(() => {
    setTramos(TRAMOS_INICIALES);
    setSentidoActivo("IDA");
  }, []);

  return { tramos, sentidoActivo, cambiarSentido, cambiarDireccion, reiniciar };
}
