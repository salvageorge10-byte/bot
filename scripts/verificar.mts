/**
 * Comprobación de la lógica pura de la herramienta.
 *
 *   npm run verificar
 *
 * Cubre normalización de rubros, extracción de Instagram, links de WhatsApp,
 * el motor de scoring y el exportador de CSV — y al final audita cuatro sitios
 * reales para confirmar que la detección de webs deficientes funciona.
 *
 * No necesita API keys. La última sección sí necesita conexión a internet.
 */

import { generarCsv, nombreArchivoCsv } from "../lib/csv";
import { clasificarRubro, normalizar, resolverRubroDesdeTexto } from "../lib/rubros";
import { calcularScore } from "../lib/scoring";
import { auditarSitio, normalizarUrl } from "../lib/site-audit";
import { extraerInstagram, normalizarInstagram } from "../lib/social";
import { enlaceWhatsapp } from "../lib/telefono";
import type { EstadoGuardado, NegocioCrudo, Prospecto } from "../lib/types";

let fallos = 0;

function comprobar(nombre: string, condicion: boolean, extra = ""): void {
  console.log(
    `${condicion ? "  ok  " : " FALLA"}  ${nombre}${extra ? `  ->  ${extra}` : ""}`,
  );
  if (!condicion) fallos++;
}

function titulo(texto: string): void {
  console.log(`\n=== ${texto} ===`);
}

const negocioBase: NegocioCrudo = {
  id: "test-1",
  nombre: "Parrilla Don José",
  rubro: "restaurante",
  rubroOriginal: "restaurant",
  zona: "Palermo, CABA",
  direccion: "Av. Siempre Viva 742",
  telefono: "011 4123-4567",
  telefonoInternacional: "+54 11 4123-4567",
  sitioWeb: null,
  instagram: null,
  seguidoresInstagram: null,
  descripcion: null,
  mapsUrl: null,
  rating: null,
  cantidadResenas: null,
  fuente: "google-places",
};

titulo("Normalización y rubros");
comprobar("quita tildes", normalizar("Peluquería") === "peluqueria");
comprobar("resuelve 'Veterinaria'", resolverRubroDesdeTexto("Veterinaria") === "veterinaria");
comprobar("'pizzeria' cae en restaurante", resolverRubroDesdeTexto("pizzeria") === "restaurante");
comprobar("rubro desconocido cae en 'otro'", resolverRubroDesdeTexto("zzzz") === "otro");
comprobar("clasifica desde types de Places", clasificarRubro(["hair_care"], "otro") === "peluqueria");

titulo("Instagram");
comprobar(
  "extrae el handle del HTML",
  extraerInstagram('<a href="https://instagram.com/donjose.parrilla">IG</a>') ===
    "donjose.parrilla",
);
comprobar(
  "descarta rutas reservadas (/p/)",
  extraerInstagram('<a href="https://www.instagram.com/p/ABC123/">post</a>') === null,
);
comprobar(
  "elige el handle más repetido",
  extraerInstagram("instagram.com/uno instagram.com/dos instagram.com/dos") === "dos",
);
comprobar("normaliza @Handle", normalizarInstagram("@Zek.Webs") === "zek.webs");
comprobar(
  "normaliza una URL completa",
  normalizarInstagram("https://www.instagram.com/zek.webs/") === "zek.webs",
);

titulo("WhatsApp");
comprobar(
  "arma wa.me con número internacional",
  enlaceWhatsapp("+54 11 4123-4567") === "https://wa.me/541141234567",
);
comprobar("no adivina el país con un número nacional", enlaceWhatsapp("011 4123-4567") === null);
comprobar("devuelve null sin teléfono", enlaceWhatsapp(null) === null);

titulo("URLs");
comprobar("agrega https faltante", normalizarUrl("ejemplo.com.ar") === "https://ejemplo.com.ar/");
comprobar("rechaza texto que no es dominio", normalizarUrl("no-es-un-dominio") === null);

titulo("Scoring");
const sinWeb = calcularScore(negocioBase, null);
comprobar("sin web + teléfono + rubro fuerte da potencial alto", sinWeb.nivel === "alto", `score=${sinWeb.puntaje}`);
comprobar(
  "el factor 'no tiene sitio web' suma 30",
  sinWeb.factores.some((f) => f.puntos === 30 && f.etiqueta.includes("No tiene sitio web")),
);

const conTodo = calcularScore(
  { ...negocioBase, instagram: "donjose", cantidadResenas: 120, rating: 4.6 },
  null,
);
comprobar("un prospecto perfecto llega a 100", conTodo.puntaje === 100, `score=${conTodo.puntaje}`);

const webSana = calcularScore(
  { ...negocioBase, sitioWeb: "https://ejemplo.com" },
  {
    responde: true, https: true, responsive: true, constructorGratuito: null,
    esRedSocial: null, ultimaModificacion: null, tieneTitulo: true, problemas: [],
  },
);
comprobar("una web sana baja el score", webSana.puntaje < sinWeb.puntaje, `${webSana.puntaje} < ${sinWeb.puntaje}`);

const webMala = calcularScore(
  { ...negocioBase, sitioWeb: "https://algo.wixsite.com" },
  {
    responde: true, https: true, responsive: false,
    constructorGratuito: "Wix (plan gratuito)", esRedSocial: null,
    ultimaModificacion: null, tieneTitulo: true,
    problemas: ["No está adaptado a celulares (falta viewport)", "Está armado en Wix (plan gratuito), sin dominio propio"],
  },
);
comprobar("una web deficiente suma 20", webMala.factores.some((f) => f.puntos === 20), `score=${webMala.puntaje}`);
comprobar("deficiente puntúa más que sana", webMala.puntaje > webSana.puntaje);
comprobar(
  "todos los scores quedan entre 0 y 100",
  [sinWeb, conTodo, webSana, webMala].every((s) => s.puntaje >= 0 && s.puntaje <= 100),
);

// El negocio "perfecto" que además ya tiene una web impecable es, para ZEK,
// el peor prospecto posible: el techo tiene que bajarlo de potencial alto.
const yaResuelto = calcularScore(
  {
    ...negocioBase,
    sitioWeb: "https://ejemplo.com",
    instagram: "donjose",
    cantidadResenas: 300,
    rating: 4.8,
  },
  {
    responde: true, https: true, responsive: true, constructorGratuito: null,
    esRedSocial: null, ultimaModificacion: null, tieneTitulo: true, problemas: [],
  },
);
comprobar(
  "un negocio con web sana queda en potencial bajo",
  yaResuelto.nivel === "bajo",
  `score=${yaResuelto.puntaje} nivel=${yaResuelto.nivel}`,
);
comprobar(
  "el techo aplicado se explica en los factores",
  yaResuelto.factores.some((f) => f.etiqueta.includes("Techo por sitio en buen estado")),
);
comprobar(
  "no anota el techo si el negocio ya era bajo por sí solo",
  !webSana.factores.some((f) => f.etiqueta.includes("Techo")),
  `webSana=${webSana.puntaje}/${webSana.nivel}`,
);
comprobar(
  "sin web siempre gana a con web sana, a igualdad de lo demás",
  calcularScore({ ...negocioBase, instagram: "donjose", cantidadResenas: 300 }, null).puntaje >
    yaResuelto.puntaje,
);

titulo("Exportación CSV");
const prospecto: Prospecto = {
  ...negocioBase,
  nombre: 'Bar "El Rincón", S.A.',
  auditoria: null,
  scoring: sinWeb,
  buscadoEn: new Date().toISOString(),
};
const estados: Record<string, EstadoGuardado> = {
  "test-1": {
    estado: "interesado",
    favorito: true,
    mensajeGuardado: "Hola, ¿cómo estás?\nSegunda línea del mensaje",
    notas: null,
    actualizadoEn: "",
  },
};

const csv = generarCsv([prospecto], estados);
const lineas = csv.split("\r\n");

comprobar(
  "la cabecera trae las columnas pedidas",
  lineas[0] === "Nombre,Rubro,Zona,Instagram,Web,Teléfono,Score,Estado,Mensaje",
);
comprobar("escapa las comillas dobles", lineas[1].includes('"Bar ""El Rincón"", S.A."'));
comprobar("aplana los saltos de línea del mensaje", lineas.length === 2, `líneas=${lineas.length}`);
comprobar("marca los datos faltantes como 'No encontrado'", lineas[1].includes("No encontrado"));
comprobar("incluye el estado traducido", lineas[1].includes("Interesado"));
comprobar(
  "el nombre de archivo queda limpio",
  /^zek-prospectos-[a-z0-9-]*\d{4}-\d{2}-\d{2}\.csv$/.test(
    nombreArchivoCsv("Restaurante", "Palermo, Buenos Aires"),
  ),
  nombreArchivoCsv("Restaurante", "Palermo, Buenos Aires"),
);

titulo("Auditoría de sitios reales (requiere internet)");
const casos: Array<[string, string]> = [
  ["sitio sano", "https://example.com"],
  ["dominio inexistente", "https://este-dominio-no-existe-zek-9871.com.ar"],
  ["Facebook como sitio web", "https://www.facebook.com/algunnegocio"],
  ["Linktree como sitio web", "https://linktr.ee/algunnegocio"],
];

for (const [etiqueta, url] of casos) {
  const { auditoria } = await auditarSitio(url);
  const detalle = auditoria.problemas.length
    ? auditoria.problemas.join(" | ")
    : "sin problemas detectados";
  console.log(
    `        ${etiqueta.padEnd(26)} responde=${String(auditoria.responde).padEnd(5)} ${detalle}`,
  );
}

const caido = (await auditarSitio("https://este-dominio-no-existe-zek-9871.com.ar")).auditoria;
comprobar("detecta un dominio caído", !caido.responde && caido.problemas.length > 0);

const facebook = (await auditarSitio("https://www.facebook.com/algunnegocio")).auditoria;
comprobar("detecta una red social disfrazada de web", facebook.esRedSocial === "Facebook");

console.log(
  `\n${fallos === 0 ? "Todas las comprobaciones pasaron." : `${fallos} comprobación(es) fallaron.`}\n`,
);
process.exit(fallos === 0 ? 0 : 1);
