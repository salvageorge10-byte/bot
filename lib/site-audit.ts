import { fetchConTimeout, leerTextoLimitado } from "./fetch-con-limite";
import { extraerInstagram } from "./social";
import type { AuditoriaSitio } from "./types";

/**
 * Audita el sitio de un negocio abriéndolo de verdad.
 *
 * Esta es la señal de venta más honesta que produce la herramienta: en vez de
 * suponer que un sitio es viejo, comprobamos si responde, si contempla móvil,
 * si es HTTPS y si en realidad es un subdominio gratuito o un Facebook
 * disfrazado de sitio web.
 */

/** Constructores gratuitos: web propia con dominio propio es una venta clara. */
const CONSTRUCTORES_GRATUITOS: Array<{ dominio: string; nombre: string }> = [
  { dominio: "wixsite.com", nombre: "Wix (plan gratuito)" },
  { dominio: "blogspot.com", nombre: "Blogspot" },
  { dominio: "wordpress.com", nombre: "WordPress.com (plan gratuito)" },
  { dominio: "weebly.com", nombre: "Weebly" },
  { dominio: "webnode.", nombre: "Webnode" },
  { dominio: "jimdosite.com", nombre: "Jimdo" },
  { dominio: "mystrikingly.com", nombre: "Strikingly" },
  { dominio: "site123.me", nombre: "SITE123" },
  { dominio: "godaddysites.com", nombre: "GoDaddy Website Builder" },
  { dominio: "negocio.site", nombre: "Google Sites de negocio" },
  { dominio: "sites.google.com", nombre: "Google Sites" },
  { dominio: "mitiendanube.com", nombre: "Tiendanube (subdominio)" },
  { dominio: "empresa.site", nombre: "Sitio gratuito autogenerado" },
  { dominio: "business.site", nombre: "Google Mi Negocio (sitio autogenerado)" },
];

/** Un perfil social listado como "sitio web" no es un sitio web. */
const REDES_SOCIALES: Array<{ dominio: string; nombre: string }> = [
  { dominio: "facebook.com", nombre: "Facebook" },
  { dominio: "instagram.com", nombre: "Instagram" },
  { dominio: "linktr.ee", nombre: "Linktree" },
  { dominio: "linktree.com", nombre: "Linktree" },
  { dominio: "wa.me", nombre: "WhatsApp" },
  { dominio: "api.whatsapp.com", nombre: "WhatsApp" },
  { dominio: "tiktok.com", nombre: "TikTok" },
  { dominio: "linkedin.com", nombre: "LinkedIn" },
];

export interface ResultadoAuditoria {
  auditoria: AuditoriaSitio;
  /** Instagram encontrado dentro del HTML del sitio, si había. */
  instagram: string | null;
}

function auditoriaCaida(motivo: string): AuditoriaSitio {
  return {
    responde: false,
    https: false,
    responsive: false,
    constructorGratuito: null,
    esRedSocial: null,
    ultimaModificacion: null,
    tieneTitulo: false,
    problemas: [motivo],
  };
}

export function normalizarUrl(valor: string | null): string | null {
  if (!valor) return null;
  const texto = valor.trim();
  if (!texto) return null;

  const conProtocolo = /^https?:\/\//i.test(texto) ? texto : `https://${texto}`;
  try {
    const url = new URL(conProtocolo);
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export async function auditarSitio(
  urlCruda: string,
): Promise<ResultadoAuditoria> {
  const url = normalizarUrl(urlCruda);
  if (!url) {
    return {
      auditoria: auditoriaCaida("La dirección del sitio no es válida"),
      instagram: null,
    };
  }

  const host = new URL(url).hostname.toLowerCase();

  // Un perfil social no necesita que lo descarguemos para saber qué es.
  const red = REDES_SOCIALES.find((r) => host.endsWith(r.dominio) || host === r.dominio);
  if (red) {
    return {
      auditoria: {
        responde: true,
        https: url.startsWith("https://"),
        responsive: true,
        constructorGratuito: null,
        esRedSocial: red.nombre,
        ultimaModificacion: null,
        tieneTitulo: true,
        problemas: [
          `El "sitio web" es un perfil de ${red.nombre}, no una web propia`,
        ],
      },
      instagram: red.nombre === "Instagram" ? extraerInstagram(url) : null,
    };
  }

  let respuesta: Response;
  try {
    respuesta = await fetchConTimeout(url, {
      timeoutMs: 9000,
      redirect: "follow",
      headers: { Accept: "text/html,application/xhtml+xml" },
    });
  } catch {
    return {
      auditoria: auditoriaCaida("El dominio no responde o está caído"),
      instagram: null,
    };
  }

  if (respuesta.status >= 400) {
    return {
      auditoria: auditoriaCaida(
        `El sitio devuelve un error HTTP ${respuesta.status}`,
      ),
      instagram: null,
    };
  }

  const urlFinal = respuesta.url || url;
  const hostFinal = new URL(urlFinal).hostname.toLowerCase();
  const html = await leerTextoLimitado(respuesta);

  const constructor = CONSTRUCTORES_GRATUITOS.find((c) =>
    hostFinal.includes(c.dominio),
  );

  const auditoria: AuditoriaSitio = {
    responde: true,
    https: urlFinal.startsWith("https://"),
    responsive: /<meta[^>]+name=["']?viewport["']?/i.test(html),
    constructorGratuito: constructor?.nombre ?? null,
    esRedSocial: null,
    ultimaModificacion: respuesta.headers.get("last-modified"),
    tieneTitulo: /<title[^>]*>\s*\S[^<]*<\/title>/i.test(html),
    problemas: [],
  };

  if (!auditoria.https) {
    auditoria.problemas.push("No usa HTTPS: los navegadores lo marcan inseguro");
  }
  if (!auditoria.responsive) {
    auditoria.problemas.push("No está adaptado a celulares (falta viewport)");
  }
  if (auditoria.constructorGratuito) {
    auditoria.problemas.push(
      `Está armado en ${auditoria.constructorGratuito}, sin dominio propio`,
    );
  }
  if (!auditoria.tieneTitulo) {
    auditoria.problemas.push("No tiene título de página: Google no sabe qué mostrar");
  }
  if (html.length > 0 && html.length < 900) {
    auditoria.problemas.push("La página está prácticamente vacía");
  }
  if (auditoria.ultimaModificacion) {
    const fecha = new Date(auditoria.ultimaModificacion);
    if (!Number.isNaN(fecha.getTime())) {
      const anios = (Date.now() - fecha.getTime()) / (1000 * 60 * 60 * 24 * 365);
      if (anios >= 2) {
        auditoria.problemas.push(
          `Sin actualizaciones hace más de ${Math.floor(anios)} años`,
        );
      }
    }
  }

  return { auditoria, instagram: extraerInstagram(html) };
}

/** Un sitio es "deficiente" si acumuló al menos un problema real. */
export function sitioEsDeficiente(auditoria: AuditoriaSitio | null): boolean {
  if (!auditoria) return false;
  return auditoria.problemas.length > 0;
}
