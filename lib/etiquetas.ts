import type { EstadoProspecto } from "./types";

/**
 * Etiquetas de los estados del pipeline.
 *
 * Viven acá y no en `storage.ts` para que módulos sin React —el exportador de
 * CSV, por ejemplo— puedan usarlas sin arrastrar el store del cliente.
 */

export const ETIQUETAS_ESTADO: Record<EstadoProspecto, string> = {
  "sin-contactar": "Sin contactar",
  contactado: "Contactado",
  respondio: "Respondió",
  interesado: "Interesado",
  cliente: "Cliente",
  "no-interesado": "No interesado",
};

export const ORDEN_ESTADOS: EstadoProspecto[] = [
  "sin-contactar",
  "contactado",
  "respondio",
  "interesado",
  "cliente",
  "no-interesado",
];
