import { definicionRubro } from "./rubros";
import { sitioEsDeficiente } from "./site-audit";
import type {
  AuditoriaSitio,
  FactorScore,
  NegocioCrudo,
  NivelPotencial,
  Scoring,
} from "./types";

/**
 * Scoring determinista de 0 a 100.
 *
 * Deliberadamente NO lo calcula la IA. Un modelo puntuando el mismo negocio
 * dos veces devuelve 78 y después 84, y una tabla que se ordena por score deja
 * de ser confiable. Acá las reglas son fijas, auditables y reproducibles; la
 * IA se ocupa de explicar el resultado y de escribir el mensaje.
 *
 * Los pesos son los pedidos en el brief. El máximo alcanzable es 80 puntos
 * (nadie puede sumar "sin web" y "web deficiente" a la vez), así que al final
 * se reescala a 0-100 para que un prospecto perfecto dé 100.
 *
 * Encima del modelo aditivo hay una sola regla correctiva —el techo por sitio
 * sano, más abajo— porque sin ella el score premiaba a negocios que no
 * necesitan lo que ZEK vende.
 */

const PUNTOS_MAXIMOS = 80;

const PESOS = {
  sinWeb: 30,
  webDeficiente: 20,
  instagram: 15,
  interaccion: 10,
  contacto: 10,
  /** El rubro aporta entre 8 y 15 según cuánto le sirva una web. */
  rubroMaximo: 15,
} as const;

function factorWeb(
  negocio: NegocioCrudo,
  auditoria: AuditoriaSitio | null,
): FactorScore {
  if (!negocio.sitioWeb) {
    return {
      etiqueta: "No tiene sitio web",
      puntos: PESOS.sinWeb,
      detalle:
        "Es la oportunidad más directa: hoy no aparece en Google fuera de Maps",
    };
  }

  if (auditoria && !auditoria.responde) {
    return {
      etiqueta: "El sitio está caído",
      puntos: PESOS.sinWeb,
      detalle:
        auditoria.problemas[0] ??
        "El dominio figura cargado pero no responde",
    };
  }

  if (sitioEsDeficiente(auditoria)) {
    return {
      etiqueta: "Tiene sitio, pero deficiente",
      puntos: PESOS.webDeficiente,
      detalle: auditoria!.problemas.join(" · "),
    };
  }

  return {
    etiqueta: "Ya tiene un sitio en buen estado",
    puntos: 0,
    detalle: "Responde, es HTTPS y está adaptado a celulares",
  };
}

function factorInstagram(negocio: NegocioCrudo): FactorScore {
  if (!negocio.instagram) {
    return {
      etiqueta: "Sin Instagram detectado",
      puntos: 0,
      detalle: "No se encontró perfil público asociado al negocio",
    };
  }

  return {
    etiqueta: "Instagram activo",
    puntos: PESOS.instagram,
    detalle: `Ya invierte en presencia digital (@${negocio.instagram})`,
  };
}

function factorInteraccion(negocio: NegocioCrudo): FactorScore {
  // Seguidores de Instagram cuando el usuario los cargó a mano.
  if (negocio.seguidoresInstagram != null) {
    if (negocio.seguidoresInstagram >= 1000) {
      return {
        etiqueta: "Audiencia consolidada",
        puntos: PESOS.interaccion,
        detalle: `${negocio.seguidoresInstagram.toLocaleString("es-AR")} seguidores en Instagram`,
      };
    }
    if (negocio.seguidoresInstagram >= 300) {
      return {
        etiqueta: "Audiencia en crecimiento",
        puntos: 5,
        detalle: `${negocio.seguidoresInstagram.toLocaleString("es-AR")} seguidores en Instagram`,
      };
    }
  }

  // Sin seguidores, las reseñas de Google son el mejor proxy real de tracción.
  const resenas = negocio.cantidadResenas ?? 0;
  if (resenas >= 25) {
    return {
      etiqueta: "Buena tracción de clientes",
      puntos: PESOS.interaccion,
      detalle: `${resenas} reseñas en Google${negocio.rating ? ` · ${negocio.rating} estrellas` : ""}`,
    };
  }
  if (resenas >= 5) {
    return {
      etiqueta: "Algo de tracción",
      puntos: 5,
      detalle: `${resenas} reseñas en Google`,
    };
  }

  return {
    etiqueta: "Sin datos de interacción",
    puntos: 0,
    detalle: "No hay seguidores ni reseñas suficientes para medirlo",
  };
}

function factorContacto(negocio: NegocioCrudo): FactorScore {
  if (negocio.telefono) {
    return {
      etiqueta: "Tiene contacto público",
      puntos: PESOS.contacto,
      detalle: `Teléfono disponible: ${negocio.telefono}`,
    };
  }

  if (negocio.instagram || negocio.sitioWeb) {
    return {
      etiqueta: "Contacto parcial",
      puntos: 4,
      detalle: "Sin teléfono público, pero hay un canal digital para escribirle",
    };
  }

  return {
    etiqueta: "Sin canal de contacto",
    puntos: 0,
    detalle: "Habría que averiguar cómo llegar al dueño",
  };
}

function factorRubro(negocio: NegocioCrudo): FactorScore {
  const definicion = definicionRubro(negocio.rubro);
  return {
    etiqueta: `Rubro con potencial: ${definicion.etiqueta}`,
    puntos: Math.min(definicion.valorWeb, PESOS.rubroMaximo),
    detalle: definicion.razonValorWeb,
  };
}

function nivelDesdePuntaje(puntaje: number): NivelPotencial {
  if (puntaje >= 65) return "alto";
  if (puntaje >= 40) return "medio";
  return "bajo";
}

/**
 * Un negocio cuya web ya funciona bien queda en potencial bajo, puntúe lo que
 * puntúe en todo lo demás.
 *
 * Sin esta regla el modelo aditivo se contradice a sí mismo: Instagram,
 * reseñas, contacto y rubro suman 50 puntos que miden "qué tan buen negocio
 * es", no "qué tanto necesita una web". Un restaurante con sitio impecable,
 * Instagram activo y 300 reseñas llegaba a 63 y caía en potencial medio,
 * mezclado con leads reales — cuando para ZEK es justamente el peor prospecto
 * para vender un sitio nuevo. Como mucho es una venta de rediseño, y eso no
 * se prioriza igual.
 */
function tieneWebSana(
  negocio: NegocioCrudo,
  auditoria: AuditoriaSitio | null,
): boolean {
  return Boolean(
    negocio.sitioWeb &&
      auditoria?.responde &&
      auditoria.problemas.length === 0,
  );
}

export function calcularScore(
  negocio: NegocioCrudo,
  auditoria: AuditoriaSitio | null,
): Scoring {
  const factores: FactorScore[] = [
    factorWeb(negocio, auditoria),
    factorInstagram(negocio),
    factorInteraccion(negocio),
    factorContacto(negocio),
    factorRubro(negocio),
  ];

  const bruto = factores.reduce((total, f) => total + f.puntos, 0);
  const puntaje = Math.min(100, Math.round((bruto / PUNTOS_MAXIMOS) * 100));

  let nivel = nivelDesdePuntaje(puntaje);

  // Solo anotamos el techo cuando efectivamente bajó el nivel; si el negocio
  // ya era "bajo" por sí solo, agregar la nota sería ruido.
  if (nivel !== "bajo" && tieneWebSana(negocio, auditoria)) {
    factores.push({
      etiqueta: "Techo por sitio en buen estado",
      puntos: 0,
      detalle: `Puntúa ${puntaje} por lo demás, pero su web ya funciona: como mucho es una venta de rediseño`,
    });
    nivel = "bajo";
  }

  return { puntaje, nivel, factores };
}

export const ETIQUETAS_NIVEL: Record<
  NivelPotencial,
  { emoji: string; texto: string }
> = {
  alto: { emoji: "🔥", texto: "Potencial alto" },
  medio: { emoji: "🟡", texto: "Potencial medio" },
  bajo: { emoji: "⚪", texto: "Potencial bajo" },
};
