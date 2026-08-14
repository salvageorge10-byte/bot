import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { etiquetaRubro } from "./rubros";
import type { Prospecto, RespuestaMensajes, VarianteMensaje } from "./types";

/**
 * Servicio de IA. Solo corre en el servidor: la key nunca llega al navegador.
 *
 * Dos responsabilidades, ninguna de ellas puntuar:
 *   1. Explicar en una frase por qué el negocio es buen prospecto.
 *   2. Escribir las tres variantes de mensaje.
 *
 * El score lo calcula `scoring.ts` de forma determinista — ver el comentario
 * de ese archivo para el razonamiento.
 *
 * Sin ANTHROPIC_API_KEY la herramienta no se rompe: cae a plantillas locales,
 * que son peores pero funcionan.
 */

const MODELO = "claude-opus-5";

const ESQUEMA_RESPUESTA = {
  type: "object",
  properties: {
    analisis: {
      type: "string",
      description:
        "Una o dos frases explicando por qué este negocio es buen prospecto, usando solo los datos provistos.",
    },
    profesional: {
      type: "string",
      description: "Mensaje en tono profesional y cordial. Máximo 90 palabras.",
    },
    amigable: {
      type: "string",
      description: "Mensaje en tono cercano y relajado. Máximo 80 palabras.",
    },
    corta: {
      type: "string",
      description: "Versión muy corta, de 2 o 3 frases. Máximo 40 palabras.",
    },
  },
  required: ["analisis", "profesional", "amigable", "corta"],
  additionalProperties: false,
} as const;

const INSTRUCCIONES = `Escribís mensajes de primer contacto para ZEK.WEBS, un estudio de diseño y desarrollo web argentino que hace sitios a medida para negocios locales (sin plantillas).

Estos mensajes los manda una persona por Instagram o WhatsApp, a mano, uno por uno. No es una campaña automatizada.

Reglas que no se negocian:

1. No inventes NADA. Solo podés mencionar datos que aparezcan en la ficha del negocio. Si no sabés si tienen delivery, sucursales, cuántos años llevan abiertos o cómo les va, no lo menciones. Nunca digas "vi tu Instagram" ni "estuve mirando tu web" si esos datos no están en la ficha.
2. Sonás como una persona, no como un bot de ventas. Nada de "Espero que este mensaje te encuentre bien", "Somos líderes en", "soluciones digitales integrales" ni signos de exclamación de más.
3. Español rioplatense: voseo (tenés, querés, sos), natural, sin españolismos.
4. Corto. Nadie lee un párrafo de un desconocido.
5. Mencioná algo concreto y verificable del negocio cuando lo tengas: el nombre, el rubro, la zona. Si el dato clave es que no tienen web, decilo sin sonar agresivo ni condescendiente.
6. Cerrá ofreciendo una propuesta o demo sin costo y sin compromiso. No pidas una reunión de una hora ni presiones.
7. No exageres resultados. Nada de "triplicá tus ventas" ni promesas de posicionamiento.
8. No escribas el asunto ni la firma. Solo el cuerpo del mensaje.
9. Nunca uses corchetes ni placeholders del tipo [tu nombre] o [rubro].

El campo "analisis" es distinto: no es un mensaje para el negocio, es una nota interna para el vendedor. Una o dos frases, directas, explicando por qué conviene contactarlo.`;

function fichaDelNegocio(prospecto: Prospecto): string {
  const lineas: string[] = [
    `Nombre: ${prospecto.nombre}`,
    `Rubro: ${etiquetaRubro(prospecto.rubro)}`,
    `Zona: ${prospecto.zona ?? "no disponible"}`,
    `Sitio web: ${prospecto.sitioWeb ?? "NO TIENE"}`,
    `Instagram: ${prospecto.instagram ? `@${prospecto.instagram}` : "no encontrado"}`,
    `Teléfono público: ${prospecto.telefono ?? "no disponible"}`,
    `Score de potencial: ${prospecto.scoring.puntaje}/100 (${prospecto.scoring.nivel})`,
  ];

  if (prospecto.descripcion) {
    lineas.push(`Descripción del negocio: ${prospecto.descripcion}`);
  }
  if (prospecto.rating != null && prospecto.cantidadResenas != null) {
    lineas.push(
      `Google: ${prospecto.rating} estrellas sobre ${prospecto.cantidadResenas} reseñas`,
    );
  }
  if (prospecto.seguidoresInstagram != null) {
    lineas.push(`Seguidores en Instagram: ${prospecto.seguidoresInstagram}`);
  }
  if (prospecto.auditoria && prospecto.auditoria.problemas.length > 0) {
    lineas.push(
      `Problemas detectados en su sitio actual: ${prospecto.auditoria.problemas.join("; ")}`,
    );
  }

  lineas.push("");
  lineas.push("Factores del score:");
  for (const factor of prospecto.scoring.factores) {
    if (factor.puntos === 0) continue;
    lineas.push(`- ${factor.etiqueta} (+${factor.puntos}): ${factor.detalle}`);
  }

  return lineas.join("\n");
}

export function iaDisponible(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

// --- Plantillas de respaldo -------------------------------------------------

function plantillas(prospecto: Prospecto): VarianteMensaje[] {
  const nombre = prospecto.nombre;
  const rubro = etiquetaRubro(prospecto.rubro).toLowerCase();
  const zona = prospecto.zona ? ` en ${prospecto.zona}` : "";
  const sinWeb = !prospecto.sitioWeb;

  const gancho = sinWeb
    ? `Vi que ${nombre} todavía no tiene sitio web propio.`
    : `Vi el sitio de ${nombre} y creo que se le puede sacar bastante más provecho.`;

  return [
    {
      tono: "profesional",
      titulo: "Profesional",
      texto:
        `Hola, ¿cómo estás? Te escribo de ZEK.WEBS, un estudio que diseña y desarrolla sitios web a medida para negocios locales.\n\n` +
        `${gancho} Trabajamos con ${rubro}s${zona} y armamos sitios pensados para que la gente que los busca en Google los encuentre y termine escribiendo.\n\n` +
        `Si te interesa, te preparo una propuesta con una idea concreta para ${nombre}, sin costo y sin compromiso. ¿Te la mando?`,
    },
    {
      tono: "amigable",
      titulo: "Amigable",
      texto:
        `¡Hola! Soy de ZEK.WEBS, hacemos páginas web para negocios como el tuyo.\n\n` +
        `${gancho} Me pareció que se podía armar algo lindo y que sume de verdad.\n\n` +
        `Si querés te armo una demo para que veas cómo quedaría, sin costo. Vos después decidís tranquilo.`,
    },
    {
      tono: "corta",
      titulo: "Muy corta",
      texto:
        `Hola, soy de ZEK.WEBS. ${sinWeb ? `Vi que ${nombre} no tiene web todavía` : `Vi la web de ${nombre}`}. ` +
        `¿Te armo una propuesta sin cargo para que veas cómo quedaría? Sin compromiso.`,
    },
  ];
}

// --- Generación con Claude --------------------------------------------------

function extraerJson(texto: string): Record<string, string> {
  const datos = JSON.parse(texto) as Record<string, unknown>;
  const salida: Record<string, string> = {};
  for (const [clave, valor] of Object.entries(datos)) {
    if (typeof valor === "string") salida[clave] = valor.trim();
  }
  return salida;
}

export async function generarMensajes(
  prospecto: Prospecto,
): Promise<RespuestaMensajes & { analisis: string | null }> {
  const clave = process.env.ANTHROPIC_API_KEY?.trim();

  if (!clave) {
    return {
      variantes: plantillas(prospecto),
      generadoPor: "plantilla",
      analisis: null,
      advertencia:
        "Sin ANTHROPIC_API_KEY: estos mensajes salen de plantillas locales, no de la IA.",
    };
  }

  const cliente = new Anthropic({ apiKey: clave });

  try {
    const respuesta = await cliente.messages.create({
      model: MODELO,
      max_tokens: 8000,
      system: INSTRUCCIONES,
      output_config: {
        effort: "medium",
        format: { type: "json_schema", schema: ESQUEMA_RESPUESTA },
      },
      messages: [
        {
          role: "user",
          content:
            `Ficha del negocio a contactar:\n\n${fichaDelNegocio(prospecto)}\n\n` +
            `Escribí el análisis interno y las tres variantes de mensaje.`,
        },
      ],
    });

    if (respuesta.stop_reason === "refusal") {
      return {
        variantes: plantillas(prospecto),
        generadoPor: "plantilla",
        analisis: null,
        advertencia:
          "El modelo no generó el mensaje para este negocio. Se muestran las plantillas locales.",
      };
    }

    const bloque = respuesta.content.find((b) => b.type === "text");
    if (!bloque || bloque.type !== "text") {
      throw new Error("La respuesta del modelo no trajo texto");
    }

    const datos = extraerJson(bloque.text);
    const variantes: VarianteMensaje[] = [
      { tono: "profesional", titulo: "Profesional", texto: datos.profesional },
      { tono: "amigable", titulo: "Amigable", texto: datos.amigable },
      { tono: "corta", titulo: "Muy corta", texto: datos.corta },
    ].filter((v): v is VarianteMensaje => Boolean(v.texto));

    if (variantes.length === 0) {
      throw new Error("El modelo no devolvió ninguna variante utilizable");
    }

    return {
      variantes,
      generadoPor: "claude",
      analisis: datos.analisis ?? null,
      advertencia: null,
    };
  } catch (error) {
    const detalle =
      error instanceof Error ? error.message : "error desconocido";

    return {
      variantes: plantillas(prospecto),
      generadoPor: "plantilla",
      analisis: null,
      advertencia: `No se pudo usar la IA (${detalle}). Se muestran plantillas locales.`,
    };
  }
}
