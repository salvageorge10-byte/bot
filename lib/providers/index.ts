import { resolverRubroDesdeTexto } from "../rubros";
import type { FuenteDatos, NegocioCrudo, ParametrosBusqueda } from "../types";
import { buscarEnGooglePlaces, googlePlacesDisponible } from "./google-places";
import { buscarEnOpenStreetMap, ErrorProveedor } from "./overpass";

export { ErrorProveedor, googlePlacesDisponible };

export interface ResultadoProveedor {
  negocios: NegocioCrudo[];
  fuente: FuenteDatos;
  advertencias: string[];
}

/**
 * Elige el provider y ejecuta la búsqueda.
 *
 * Con GOOGLE_MAPS_API_KEY configurada usa Google Places. Si esa llamada falla
 * por un problema del servicio (cuota, red), cae a OpenStreetMap en vez de
 * dejar al usuario sin resultados — pero avisa cuál usó y por qué.
 */
export async function buscarNegocios(
  parametros: ParametrosBusqueda,
): Promise<ResultadoProveedor> {
  const rubro = resolverRubroDesdeTexto(parametros.rubro);
  const advertencias: string[] = [];

  if (googlePlacesDisponible()) {
    try {
      const negocios = await buscarEnGooglePlaces(parametros, rubro);
      return { negocios, fuente: "google-places", advertencias };
    } catch (error) {
      const detalle =
        error instanceof ErrorProveedor ? error.message : "error desconocido";
      advertencias.push(
        `Google Places falló (${detalle}). Se usó OpenStreetMap como respaldo.`,
      );
    }
  } else {
    advertencias.push(
      "Sin GOOGLE_MAPS_API_KEY configurada: los resultados vienen de OpenStreetMap, " +
        "que tiene menos cobertura de comercios chicos.",
    );
  }

  const negocios = await buscarEnOpenStreetMap(parametros, rubro);
  return { negocios, fuente: "openstreetmap", advertencias };
}
