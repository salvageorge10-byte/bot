import { fetchConTimeout } from "../fetch-con-limite";
import { clasificarRubro, definicionRubro, RUBROS } from "../rubros";
import { normalizarInstagram } from "../social";
import { normalizarUrl } from "../site-audit";
import type { NegocioCrudo, ParametrosBusqueda, Rubro } from "../types";

/**
 * Provider gratuito basado en OpenStreetMap.
 *
 * No requiere API key y funciona apenas clonás el proyecto. A cambio, la
 * cobertura de comercios chicos en Argentina es despareja: muchos negocios
 * reales simplemente no están cargados en OSM. Es el respaldo, no el ideal.
 *
 * Dos servicios públicos, ambos con rate limit — de ahí el User-Agent
 * identificatorio y los timeouts cortos.
 */

const URL_NOMINATIM = "https://nominatim.openstreetmap.org/search";
const URL_OVERPASS =
  process.env.OVERPASS_API_URL || "https://overpass-api.de/api/interpreter";

interface CajaGeografica {
  sur: number;
  norte: number;
  oeste: number;
  este: number;
  nombreCompleto: string;
}

interface ElementoOverpass {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export class ErrorProveedor extends Error {
  constructor(
    message: string,
    readonly sugerencia?: string,
  ) {
    super(message);
    this.name = "ErrorProveedor";
  }
}

/** Traduce "Palermo, Buenos Aires" a un rectángulo de coordenadas. */
async function geocodificar(ubicacion: string): Promise<CajaGeografica> {
  const url = new URL(URL_NOMINATIM);
  url.searchParams.set("q", ubicacion);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  url.searchParams.set("accept-language", "es");

  let respuesta: Response;
  try {
    respuesta = await fetchConTimeout(url.toString(), { timeoutMs: 12_000 });
  } catch {
    throw new ErrorProveedor(
      "No se pudo contactar al servicio de geocodificación de OpenStreetMap.",
      "Revisá tu conexión y volvé a intentar en unos segundos.",
    );
  }

  if (!respuesta.ok) {
    throw new ErrorProveedor(
      `El servicio de geocodificación respondió ${respuesta.status}.`,
      "Nominatim limita las consultas seguidas. Esperá un momento y reintentá.",
    );
  }

  const datos = (await respuesta.json()) as Array<{
    boundingbox?: [string, string, string, string];
    display_name?: string;
  }>;

  const primero = datos[0];
  if (!primero?.boundingbox) {
    throw new ErrorProveedor(
      `No se encontró la ubicación "${ubicacion}".`,
      "Probá con un formato más completo, por ejemplo: Palermo, Buenos Aires, Argentina.",
    );
  }

  const [sur, norte, oeste, este] = primero.boundingbox.map(Number);
  return {
    sur,
    norte,
    oeste,
    este,
    nombreCompleto: primero.display_name ?? ubicacion,
  };
}

function construirConsulta(
  rubro: Rubro,
  caja: CajaGeografica,
  limite: number,
): string {
  const definicion = definicionRubro(rubro);

  // Para "otro" barremos todas las categorías conocidas: es lo más útil que
  // podemos hacer sin saber qué buscaba el usuario.
  const filtros =
    definicion.overpass.length > 0
      ? definicion.overpass
      : RUBROS.flatMap((r) => r.overpass);

  const area = `${caja.sur},${caja.oeste},${caja.norte},${caja.este}`;
  const cuerpo = filtros
    .flatMap((filtro) => [
      `  node[${filtro}][name](${area});`,
      `  way[${filtro}][name](${area});`,
    ])
    .join("\n");

  return `[out:json][timeout:25];\n(\n${cuerpo}\n);\nout center tags ${limite * 3};`;
}

function primerValor(
  tags: Record<string, string>,
  claves: string[],
): string | null {
  for (const clave of claves) {
    const valor = tags[clave];
    if (valor && valor.trim()) return valor.trim();
  }
  return null;
}

function construirZona(tags: Record<string, string>): string | null {
  const partes = [
    tags["addr:suburb"],
    tags["addr:neighbourhood"],
    tags["addr:city"],
    tags["addr:town"],
    tags["addr:state"],
  ].filter((p): p is string => Boolean(p && p.trim()));

  if (partes.length === 0) return null;
  return [...new Set(partes)].slice(0, 2).join(", ");
}

function construirDireccion(tags: Record<string, string>): string | null {
  const calle = tags["addr:street"];
  const numero = tags["addr:housenumber"];
  const ciudad = tags["addr:city"] ?? tags["addr:town"];

  const partes: string[] = [];
  if (calle) partes.push(numero ? `${calle} ${numero}` : calle);
  if (ciudad) partes.push(ciudad);

  return partes.length > 0 ? partes.join(", ") : null;
}

export async function buscarEnOpenStreetMap(
  parametros: ParametrosBusqueda,
  rubro: Rubro,
): Promise<NegocioCrudo[]> {
  const caja = await geocodificar(parametros.ubicacion);
  const consulta = construirConsulta(rubro, caja, parametros.cantidad);

  let respuesta: Response;
  try {
    respuesta = await fetchConTimeout(URL_OVERPASS, {
      method: "POST",
      timeoutMs: 40_000,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ data: consulta }).toString(),
    });
  } catch {
    throw new ErrorProveedor(
      "El servidor de OpenStreetMap (Overpass) no respondió a tiempo.",
      "Es un servicio comunitario y a veces se satura. Reintentá en un minuto.",
    );
  }

  if (respuesta.status === 429 || respuesta.status === 504) {
    throw new ErrorProveedor(
      "OpenStreetMap está rechazando consultas por exceso de tráfico.",
      "Esperá un minuto antes de volver a buscar, o configurá GOOGLE_MAPS_API_KEY.",
    );
  }

  if (!respuesta.ok) {
    throw new ErrorProveedor(
      `OpenStreetMap respondió ${respuesta.status}.`,
      "Probá con otra ubicación o reintentá más tarde.",
    );
  }

  const datos = (await respuesta.json()) as { elements?: ElementoOverpass[] };
  const elementos = datos.elements ?? [];

  const vistos = new Set<string>();
  const negocios: NegocioCrudo[] = [];

  /** OSM suele guardar el teléfono ya en formato internacional. */
  const soloSiEsInternacional = (valor: string | null) =>
    valor && valor.trim().startsWith("+") ? valor.trim() : null;

  for (const elemento of elementos) {
    const tags = elemento.tags;
    if (!tags?.name) continue;

    const clave = tags.name.toLowerCase().trim();
    if (vistos.has(clave)) continue;
    vistos.add(clave);

    const lat = elemento.lat ?? elemento.center?.lat;
    const lon = elemento.lon ?? elemento.center?.lon;

    const categorias = [
      tags.amenity,
      tags.shop,
      tags.leisure,
      tags.office,
      tags.tourism,
      tags.healthcare,
      tags.cuisine,
    ].filter((c): c is string => Boolean(c));

    const telefono = primerValor(tags, [
      "phone",
      "contact:phone",
      "contact:mobile",
    ]);

    negocios.push({
      id: `osm-${elemento.type}-${elemento.id}`,
      nombre: tags.name.trim(),
      rubro: clasificarRubro(categorias, rubro),
      rubroOriginal: categorias[0] ?? null,
      zona: construirZona(tags),
      direccion: construirDireccion(tags),
      telefono,
      telefonoInternacional: soloSiEsInternacional(telefono),
      sitioWeb: normalizarUrl(
        primerValor(tags, ["website", "contact:website", "url"]),
      ),
      instagram: normalizarInstagram(
        primerValor(tags, ["contact:instagram", "instagram"]),
      ),
      seguidoresInstagram: null,
      descripcion: primerValor(tags, ["description", "note"]),
      mapsUrl:
        lat != null && lon != null
          ? `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`
          : null,
      rating: null,
      cantidadResenas: null,
      fuente: "openstreetmap",
    });

    if (negocios.length >= parametros.cantidad) break;
  }

  return negocios;
}
