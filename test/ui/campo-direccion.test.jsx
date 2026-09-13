import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import CampoDireccion from "../../src/componentes/CampoDireccion.jsx";
import { reiniciarCargaGoogleMaps } from "../../src/lib/google-maps.js";
import { instalarGoogleFalso, desinstalarGoogleFalso, lugarFalso } from "./doble-de-google.js";

describe("CampoDireccion", () => {
  let google;

  beforeEach(() => {
    reiniciarCargaGoogleMaps();
    google = instalarGoogleFalso();
  });

  afterEach(() => {
    desinstalarGoogleFalso();
    reiniciarCargaGoogleMaps();
  });

  function montar(props = {}) {
    const alCambiar = vi.fn();
    render(
      <CampoDireccion
        etiqueta="Dirección de origen"
        identificador="ida-origen"
        claveGoogleMaps="clave"
        valor={null}
        alCambiar={alCambiar}
        {...props}
      />,
    );
    return alCambiar;
  }

  test("elegir una sugerencia entrega texto, coordenada y numeración", async () => {
    const alCambiar = montar();
    await waitFor(() => expect(google.instancias.length).toBe(1));

    google.elegirEn("ida-origen", lugarFalso("Avenida Siempre Viva 742, Santiago"));

    expect(alCambiar).toHaveBeenCalledWith({
      direccion: "Avenida Siempre Viva 742, Santiago",
      latitud: -33.45,
      longitud: -70.66,
      tieneNumeracion: true,
    });
  });

  test("una calle sin número llega marcada como sin numeración", async () => {
    const alCambiar = montar();
    await waitFor(() => expect(google.instancias.length).toBe(1));

    google.elegirEn("ida-origen", lugarFalso("Avenida Providencia, Santiago", {
      conNumeracion: false,
    }));

    expect(alCambiar.mock.calls[0][0].tieneNumeracion).toBe(false);
  });

  test("las sugerencias se restringen a direcciones exactas", async () => {
    montar();
    await waitFor(() => expect(google.instancias.length).toBe(1));

    // Primera mitad de la guarda de numeración: pedirle al SDK solo
    // `street_address`. La segunda mitad la hace el servidor.
    expect(google.instancias[0].opciones.types).toEqual(["street_address"]);
    expect(google.instancias[0].opciones.fields).toContain("address_components");
  });

  test("escribir sobre una dirección confirmada descarta la coordenada", async () => {
    const usuario = userEvent.setup();
    const alCambiar = montar();
    await waitFor(() => expect(google.instancias.length).toBe(1));

    google.elegirEn("ida-origen", lugarFalso("Moneda 1025, Santiago"));
    alCambiar.mockClear();

    await usuario.type(screen.getByLabelText("Dirección de origen"), "X");

    const ultimo = alCambiar.mock.calls.at(-1)[0];
    expect(ultimo.latitud).toBeUndefined();
    expect(ultimo.tieneNumeracion).toBeUndefined();
  });

  test("vaciar el campo lo deja sin dirección", async () => {
    const usuario = userEvent.setup();
    const alCambiar = montar({ valor: { direccion: "Moneda 1025", latitud: -33.4, longitud: -70.6 } });
    await waitFor(() => expect(google.instancias.length).toBe(1));

    await usuario.clear(screen.getByLabelText("Dirección de origen"));

    expect(alCambiar).toHaveBeenLastCalledWith(null);
  });

  test("si el SDK no carga, se avisa en vez de dejar el campo mudo", async () => {
    desinstalarGoogleFalso();
    reiniciarCargaGoogleMaps();

    render(
      <CampoDireccion
        etiqueta="Dirección de origen"
        identificador="ida-origen"
        claveGoogleMaps={null}
        valor={null}
        alCambiar={vi.fn()}
      />,
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      /autocompletado de direcciones no está disponible/i,
    );
  });

  test("el error del servidor se pinta en el campo", async () => {
    montar({ error: "Esa calle no tiene numeración." });
    await waitFor(() => expect(google.instancias.length).toBe(1));

    expect(screen.getByRole("alert")).toHaveTextContent("Esa calle no tiene numeración.");
    expect(screen.getByLabelText("Dirección de origen")).toHaveAttribute("aria-invalid", "true");
  });
});
