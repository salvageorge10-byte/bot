/**
 * Modelo de datos compartido entre frontend y backend.
 *
 * Regla que atraviesa todo el archivo: cualquier campo que pueda faltar es
 * `null`, nunca un placeholder inventado. La UI traduce `null` a "No encontrado".
 */

/** Rubros con heurística de scoring propia. `otro` es el fallback. */
export type Rubro =
  | "restaurante"
  | "cafeteria"
  | "veterinaria"
  | "peluqueria"
  | "gimnasio"
  | "inmobiliaria"
  | "estetica"
  | "odontologia"
  | "hotel"
  | "taller"
  | "tienda"
  | "estudio"
  | "otro";

export type EstadoProspecto =
  | "sin-contactar"
  | "contactado"
  | "respondio"
  | "interesado"
  | "cliente"
  | "no-interesado";

export type NivelPotencial = "alto" | "medio" | "bajo";

export type FuenteDatos = "google-places" | "openstreetmap";

/** Resultado de abrir el sitio del negocio y mirarlo de verdad. */
export interface AuditoriaSitio {
  /** El dominio respondió con un status < 400. */
  responde: boolean;
  /** Sirve por HTTPS sin error de certificado. */
  https: boolean;
  /** Tiene <meta name="viewport">, es decir contempla móvil. */
  responsive: boolean;
  /** Está alojado en un constructor gratuito (wixsite, blogspot, etc.). */
  constructorGratuito: string | null;
  /** El "sitio web" es en realidad un perfil de red social. */
  esRedSocial: string | null;
  /** Valor del header Last-Modified, si el servidor lo manda. */
  ultimaModificacion: string | null;
  /** Tiene <title> no vacío. */
  tieneTitulo: boolean;
  /** Motivos legibles de por qué el sitio se considera deficiente. */
  problemas: string[];
}

/** Un negocio tal como sale del provider, ya normalizado. */
export interface NegocioCrudo {
  id: string;
  nombre: string;
  rubro: Rubro;
  rubroOriginal: string | null;
  zona: string | null;
  direccion: string | null;
  telefono: string | null;
  /** Mismo teléfono en formato internacional (+54…), si el provider lo dio.
   *  Es lo único con lo que se puede armar un link de WhatsApp sin adivinar
   *  el código de país. */
  telefonoInternacional: string | null;
  sitioWeb: string | null;
  instagram: string | null;
  seguidoresInstagram: number | null;
  descripcion: string | null;
  mapsUrl: string | null;
  rating: number | null;
  cantidadResenas: number | null;
  fuente: FuenteDatos;
}

/** Un ítem del desglose del score: cuánto sumó y por qué. */
export interface FactorScore {
  etiqueta: string;
  puntos: number;
  detalle: string;
}

export interface Scoring {
  puntaje: number;
  nivel: NivelPotencial;
  factores: FactorScore[];
}

/** Negocio + auditoría + score. Es lo que devuelve /api/search. */
export interface Prospecto extends NegocioCrudo {
  auditoria: AuditoriaSitio | null;
  scoring: Scoring;
  buscadoEn: string;
}

export type TonoMensaje = "profesional" | "amigable" | "corta";

export interface VarianteMensaje {
  tono: TonoMensaje;
  titulo: string;
  texto: string;
}

/** Lo que el usuario agrega encima de un prospecto. Vive en localStorage. */
export interface EstadoGuardado {
  estado: EstadoProspecto;
  favorito: boolean;
  mensajeGuardado: string | null;
  notas: string | null;
  actualizadoEn: string;
}

export interface ParametrosBusqueda {
  rubro: string;
  ubicacion: string;
  cantidad: number;
}

export interface RespuestaBusqueda {
  prospectos: Prospecto[];
  fuente: FuenteDatos;
  advertencias: string[];
  totalEncontrado: number;
}

export interface RespuestaMensajes {
  variantes: VarianteMensaje[];
  generadoPor: "claude" | "plantilla";
  advertencia: string | null;
}
