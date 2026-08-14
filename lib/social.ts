/**
 * Extracción de perfiles sociales a partir del HTML del sitio del negocio.
 *
 * Esto no es scraping de Instagram: es leer el link que el propio negocio
 * publicó en su web. No existe API pública y legal para buscar cuentas de
 * terceros ni para leer su cantidad de seguidores, así que ese dato queda
 * en `null` salvo que el usuario lo complete a mano.
 */

/** Rutas de instagram.com que no son nombres de usuario. */
const RUTAS_RESERVADAS = new Set([
  "p",
  "reel",
  "reels",
  "tv",
  "stories",
  "explore",
  "accounts",
  "about",
  "developer",
  "legal",
  "directory",
  "web",
  "graphql",
  "challenge",
  "privacy",
  "terms",
  "sessions",
  "emails",
  "oauth",
  "embed",
]);

const PATRON_INSTAGRAM =
  /(?:https?:\/\/)?(?:www\.)?instagram\.com\/([A-Za-z0-9._]{2,30})/gi;

/**
 * Devuelve el handle de Instagram más probable del HTML, sin la arroba.
 * Elige el que más veces aparece: el del footer suele repetirse.
 */
export function extraerInstagram(html: string): string | null {
  const conteo = new Map<string, number>();

  for (const coincidencia of html.matchAll(PATRON_INSTAGRAM)) {
    const handle = coincidencia[1];
    if (!handle) continue;

    const limpio = handle.replace(/\.$/, "").toLowerCase();
    if (RUTAS_RESERVADAS.has(limpio)) continue;
    if (limpio.length < 2) continue;
    // Un handle real tiene al menos una letra.
    if (!/[a-z]/.test(limpio)) continue;

    conteo.set(limpio, (conteo.get(limpio) ?? 0) + 1);
  }

  if (conteo.size === 0) return null;

  let mejor: string | null = null;
  let mejorConteo = 0;
  for (const [handle, veces] of conteo) {
    if (veces > mejorConteo) {
      mejor = handle;
      mejorConteo = veces;
    }
  }

  return mejor;
}

/** Normaliza cualquier forma de escribir un Instagram a solo el handle. */
export function normalizarInstagram(valor: string | null): string | null {
  if (!valor) return null;

  const texto = valor.trim();
  if (!texto) return null;

  const desdeUrl = texto.match(
    /instagram\.com\/([A-Za-z0-9._]{2,30})/i,
  );
  if (desdeUrl) return desdeUrl[1].replace(/\.$/, "").toLowerCase();

  const handle = texto.replace(/^@/, "").trim();
  if (!/^[A-Za-z0-9._]{2,30}$/.test(handle)) return null;

  return handle.toLowerCase();
}

export function urlInstagram(handle: string): string {
  return `https://www.instagram.com/${handle}/`;
}
