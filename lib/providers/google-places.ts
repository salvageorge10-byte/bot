import { fetchConTimeout } from "../fetch-con-limite";
import { clasificarRubro, etiquetaRubro } from "../rubros";
import { normalizarUrl } from "../site-audit";
import type { NegocioCrudo, ParametrosBusqueda, Rubro } from "../types";
import { ErrorProveedor } from "./overpass";

/**
 * Provider principal: Places API (New) de Google.
 *
 * Mejor cobertura de comercios que OpenStreetMap y, sobre todo, trae teléfono
 * y sitio web — los dos campos de los que depende casi todo el scoring.
 * Requiere una key de Google Cloud con facturación habilitada.
 *
 * La key vive solo acá, del lado del servidor. Nunca se expone al navegador.
 */

const URL_BUSQUEDA = "https://places.googleapis.com/v1/places:searchText";

/** Solo pedimos los campos que usamos: el field mask define el precio. */
const CAMPOS = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.shortFormattedAddress",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.googleMapsUri",
  "places.rating",
  "places.userRatingCount",
  "places.primaryType",
  "places.primaryTypeDisplayName",
  "places.types",
  "places.editorialSummary",
  "places.businessStatus",
  "nextPageToken",
].join(",");

interface LugarGoogle {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  rating?: number;
  userRatingCount?: number;
  primaryType?: string;
  primaryTypeDisplayName?: { text?: string };
  types?: string[];
  editorialSummary?: { text?: string };
  businessStatus?: string;
}

interface RespuestaGoogle {
  places?: LugarGoogle[];
  nextPageToken?: string;
  error?: { message?: string; status?: string };
}

export function googlePlacesDisponible(): boolean {
  return Boolean(process.env.GOOGLE_MAPS_API_KEY?.trim());
}

/** La dirección larga menos el país: alcanza como "zona". */
function extraerZona(lugar: LugarGoogle): string | null {
  const corta = lugar.shortFormattedAddress?.trim();
  if (corta) {
    const partes = corta.split(",").map((p) => p.trim()).filter(Boolean);
    if (partes.length > 1) return partes.slice(-2).join(", ");
    return corta;
  }

  const larga = lugar.formattedAddress?.trim();
  if (!larga) return null;

  const partes = larga.split(",").map((p) => p.trim()).filter(Boolean);
  if (partes.length <= 1) return larga;
  return partes.slice(1, 3).join(", ");
}

async function pedirPagina(
  clave: string,
  textQuery: string,
  pageSize: number,
  pageToken?: string,
): Promise<RespuestaGoogle> {
  const cuerpo: Record<string, unknown> = {
    textQuery,
    languageCode: "es",
    pageSize,
  };
  if (pageToken) cuerpo.pageToken = pageToken;

  let respuesta: Response;
  try {
    respuesta = await fetchConTimeout(URL_BUSQUEDA, {
      method: "POST",
      timeoutMs: 20_000,
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": clave,
        "X-Goog-FieldMask": CAMPOS,
      },
      body: JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorProveedor(
      "No se pudo contactar a Google Places.",
      "Revisá tu conexión a internet.",
    );
  }

  const datos = (await respuesta.json()) as RespuestaGoogle;

  if (!respuesta.ok) {
    const mensaje = datos.error?.message ?? `HTTP ${respuesta.status}`;

    if (respuesta.status === 403) {
      throw new ErrorProveedor(
        `Google Places rechazó la key: ${mensaje}`,
        "Verificá que la Places API (New) esté habilitada y que el proyecto tenga facturación activa.",
      );
    }
    if (respuesta.status === 429) {
      throw new ErrorProveedor(
        "Superaste la cuota de Google Places.",
        "Esperá unos minutos o revisá los límites de tu proyecto en Google Cloud.",
      );
    }
    throw new ErrorProveedor(`Google Places respondió: ${mensaje}`);
  }

  return datos;
}

export async function buscarEnGooglePlaces(
  parametros: ParametrosBusqueda,
  rubro: Rubro,
): Promise<NegocioCrudo[]> {
  const clave = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!clave) {
    throw new ErrorProveedor(
      "Falta GOOGLE_MAPS_API_KEY.",
      "Copiá .env.example a .env.local y completá la variable.",
    );
  }

  const terminoRubro =
    rubro === "otro" ? parametros.rubro : etiquetaRubro(rubro);
  const textQuery = `${terminoRubro} en ${parametros.ubicacion}`;

  const negocios: NegocioCrudo[] = [];
  const vistos = new Set<string>();
  let pageToken: string | undefined;

  // Places devuelve como máximo 20 por página; paginamos hasta llegar al pedido.
  while (negocios.length < parametros.cantidad) {
    const restantes = parametros.cantidad - negocios.length;
    const pageSize = Math.min(20, Math.max(1, restantes));

    const datos = await pedirPagina(clave, textQuery, pageSize, pageToken);
    const lugares = datos.places ?? [];
    if (lugares.length === 0) break;

    for (const lugar of lugares) {
      const nombre = lugar.displayName?.text?.trim();
      if (!nombre) continue;

      // Un local cerrado definitivamente no es un prospecto.
      if (lugar.businessStatus === "CLOSED_PERMANENTLY") continue;

      const id = lugar.id ?? `google-${nombre}`;
      if (vistos.has(id)) continue;
      vistos.add(id);

      const categorias = [
        lugar.primaryType,
        ...(lugar.types ?? []),
      ].filter((c): c is string => Boolean(c));

      negocios.push({
        id: `google-${id}`,
        nombre,
        rubro: clasificarRubro(categorias, rubro),
        rubroOriginal:
          lugar.primaryTypeDisplayName?.text ?? lugar.primaryType ?? null,
        zona: extraerZona(lugar),
        direccion: lugar.formattedAddress?.trim() ?? null,
        telefono:
          lugar.nationalPhoneNumber?.trim() ??
          lugar.internationalPhoneNumber?.trim() ??
          null,
        telefonoInternacional: lugar.internationalPhoneNumber?.trim() ?? null,
        sitioWeb: normalizarUrl(lugar.websiteUri ?? null),
        instagram: null,
        seguidoresInstagram: null,
        descripcion: lugar.editorialSummary?.text?.trim() ?? null,
        mapsUrl: lugar.googleMapsUri ?? null,
        rating: typeof lugar.rating === "number" ? lugar.rating : null,
        cantidadResenas:
          typeof lugar.userRatingCount === "number"
            ? lugar.userRatingCount
            : null,
        fuente: "google-places",
      });

      if (negocios.length >= parametros.cantidad) break;
    }

    pageToken = datos.nextPageToken;
    if (!pageToken) break;
  }

  return negocios;
}
