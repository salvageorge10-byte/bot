/**
 * `fetch` con timeout y tope de bytes.
 *
 * Los sitios de los negocios que auditamos son de terceros: algunos tardan
 * treinta segundos, otros devuelven un HTML de varios megas. Sin estos dos
 * límites una sola búsqueda de veinte prospectos puede colgar el servidor.
 */

export const AGENTE_USUARIO =
  "ZEK-Prospect-Finder/1.0 (herramienta interna de prospección; contacto: zek.webs)";

export async function fetchConTimeout(
  url: string,
  opciones: RequestInit & { timeoutMs?: number } = {},
): Promise<Response> {
  const { timeoutMs = 10_000, ...resto } = opciones;
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...resto,
      signal: controlador.signal,
      headers: {
        "User-Agent": AGENTE_USUARIO,
        ...(resto.headers ?? {}),
      },
    });
  } finally {
    clearTimeout(temporizador);
  }
}

/** Lee el cuerpo hasta `maxBytes` y corta el stream. */
export async function leerTextoLimitado(
  respuesta: Response,
  maxBytes = 400_000,
): Promise<string> {
  if (!respuesta.body) return "";

  const lector = respuesta.body.getReader();
  const decodificador = new TextDecoder("utf-8", { fatal: false });
  const partes: string[] = [];
  let bytes = 0;

  try {
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      if (!value) continue;

      bytes += value.byteLength;
      partes.push(decodificador.decode(value, { stream: true }));

      if (bytes >= maxBytes) break;
    }
  } catch {
    // Conexión cortada a mitad: nos quedamos con lo que alcanzamos a leer.
  } finally {
    await lector.cancel().catch(() => {});
  }

  return partes.join("");
}

/** Corre las promesas de a `tamanoLote` para no abrir 50 conexiones a la vez. */
export async function enLotes<T, R>(
  items: T[],
  tamanoLote: number,
  tarea: (item: T, indice: number) => Promise<R>,
): Promise<R[]> {
  const resultados: R[] = [];

  for (let i = 0; i < items.length; i += tamanoLote) {
    const lote = items.slice(i, i + tamanoLote);
    const hechos = await Promise.all(
      lote.map((item, j) => tarea(item, i + j)),
    );
    resultados.push(...hechos);
  }

  return resultados;
}
