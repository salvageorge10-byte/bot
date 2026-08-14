import type { Rubro } from "./types";

interface DefinicionRubro {
  id: Rubro;
  etiqueta: string;
  /** Cuánto le sirve una web a este rubro (0-15). Alimenta el scoring. */
  valorWeb: number;
  /** Por qué. Se muestra literal en el desglose del prospecto. */
  razonValorWeb: string;
  /** Sinónimos que el usuario puede escribir en el buscador. */
  sinonimos: string[];
  /** Filtros de Overpass (OpenStreetMap) que devuelven este rubro. */
  overpass: string[];
  /** Términos que Google Places puede devolver en `types` o en el nombre. */
  placesTypes: string[];
}

export const RUBROS: DefinicionRubro[] = [
  {
    id: "restaurante",
    etiqueta: "Restaurante",
    valorWeb: 15,
    razonValorWeb:
      "La gente busca menú, precios y reservas antes de decidir dónde comer",
    sinonimos: ["restaurante", "restaurant", "parrilla", "pizzeria", "bar", "comida"],
    overpass: ['"amenity"="restaurant"', '"amenity"="fast_food"', '"amenity"="bar"'],
    placesTypes: ["restaurant", "meal_takeaway", "bar", "food"],
  },
  {
    id: "cafeteria",
    etiqueta: "Cafetería",
    valorWeb: 12,
    razonValorWeb: "Carta, horarios y ubicación son lo primero que se busca",
    sinonimos: ["cafeteria", "cafe", "café", "panaderia", "panadería", "heladeria"],
    overpass: ['"amenity"="cafe"', '"shop"="bakery"'],
    placesTypes: ["cafe", "bakery"],
  },
  {
    id: "veterinaria",
    etiqueta: "Veterinaria",
    valorWeb: 15,
    razonValorWeb:
      "Urgencias, horarios y servicios se buscan en Google en el momento",
    sinonimos: ["veterinaria", "veterinario", "vet", "mascotas"],
    overpass: ['"amenity"="veterinary"'],
    placesTypes: ["veterinary_care"],
  },
  {
    id: "peluqueria",
    etiqueta: "Peluquería",
    valorWeb: 13,
    razonValorWeb: "Turnos online y galería de trabajos convierten muy bien",
    sinonimos: ["peluqueria", "peluquería", "barberia", "barbería", "salon"],
    overpass: ['"shop"="hairdresser"'],
    placesTypes: ["hair_care", "beauty_salon"],
  },
  {
    id: "gimnasio",
    etiqueta: "Gimnasio",
    valorWeb: 14,
    razonValorWeb: "Planes, precios y horarios de clases justifican una web propia",
    sinonimos: ["gimnasio", "gym", "crossfit", "pilates", "yoga"],
    overpass: ['"leisure"="fitness_centre"', '"leisure"="sports_centre"'],
    placesTypes: ["gym", "fitness_center"],
  },
  {
    id: "inmobiliaria",
    etiqueta: "Inmobiliaria",
    valorWeb: 15,
    razonValorWeb: "Sin catálogo de propiedades online el negocio pierde consultas",
    sinonimos: ["inmobiliaria", "inmobiliario", "propiedades", "bienes raices"],
    overpass: ['"office"="estate_agent"'],
    placesTypes: ["real_estate_agency"],
  },
  {
    id: "estetica",
    etiqueta: "Estética",
    valorWeb: 13,
    razonValorWeb: "Tratamientos, precios y turnos online son diferencial de venta",
    sinonimos: ["estetica", "estética", "spa", "manicura", "depilacion", "cosmetica"],
    overpass: ['"shop"="beauty"', '"leisure"="spa"'],
    placesTypes: ["spa", "beauty_salon"],
  },
  {
    id: "odontologia",
    etiqueta: "Odontología",
    valorWeb: 15,
    razonValorWeb: "Es un servicio de alta confianza: la web valida al profesional",
    sinonimos: ["odontologia", "odontología", "dentista", "dental", "consultorio"],
    overpass: ['"amenity"="dentist"', '"healthcare"="dentist"'],
    placesTypes: ["dentist", "doctor"],
  },
  {
    id: "hotel",
    etiqueta: "Hotel / Alojamiento",
    valorWeb: 15,
    razonValorWeb: "Reservas directas evitan comisiones de plataformas de terceros",
    sinonimos: ["hotel", "hostel", "cabañas", "posada", "alojamiento", "hospedaje"],
    overpass: ['"tourism"="hotel"', '"tourism"="guest_house"', '"tourism"="hostel"'],
    placesTypes: ["lodging", "hotel"],
  },
  {
    id: "taller",
    etiqueta: "Taller / Automotor",
    valorWeb: 12,
    razonValorWeb: "Se busca por urgencia en Google Maps y conviene aparecer bien",
    sinonimos: ["taller", "mecanico", "mecánico", "automotor", "gomeria", "lavadero"],
    overpass: ['"shop"="car_repair"', '"shop"="tyres"', '"shop"="car"'],
    placesTypes: ["car_repair", "car_dealer", "car_wash"],
  },
  {
    id: "tienda",
    etiqueta: "Tienda / Comercio",
    valorWeb: 14,
    razonValorWeb: "Un catálogo online amplía la venta más allá del local físico",
    sinonimos: ["tienda", "local", "comercio", "indumentaria", "ropa", "kiosco", "libreria"],
    overpass: ['"shop"="clothes"', '"shop"="shoes"', '"shop"="gift"', '"shop"="books"'],
    placesTypes: ["clothing_store", "shoe_store", "store", "book_store"],
  },
  {
    id: "estudio",
    etiqueta: "Estudio profesional",
    valorWeb: 14,
    razonValorWeb: "Servicios profesionales necesitan una web que transmita seriedad",
    sinonimos: ["estudio", "abogado", "contador", "arquitecto", "consultora", "escribania"],
    overpass: ['"office"="lawyer"', '"office"="accountant"', '"office"="architect"'],
    placesTypes: ["lawyer", "accounting", "insurance_agency"],
  },
  {
    id: "otro",
    etiqueta: "Otro",
    valorWeb: 8,
    razonValorWeb: "Negocio local: una web mejora su presencia en búsquedas de Google",
    sinonimos: [],
    overpass: [],
    placesTypes: [],
  },
];

const POR_ID = new Map(RUBROS.map((r) => [r.id, r]));

export function definicionRubro(id: Rubro): DefinicionRubro {
  return POR_ID.get(id) ?? POR_ID.get("otro")!;
}

export function etiquetaRubro(id: Rubro): string {
  return definicionRubro(id).etiqueta;
}

/** Minúsculas y sin tildes, para comparar lo que escribe el usuario. */
export function normalizar(texto: string): string {
  const descompuesto = texto.toLowerCase().normalize("NFD");
  let salida = "";
  for (const caracter of descompuesto) {
    const codigo = caracter.codePointAt(0)!;
    // Rango de marcas diacríticas combinantes: se descartan.
    if (codigo >= 0x0300 && codigo <= 0x036f) continue;
    salida += caracter;
  }
  return salida.trim();
}

/** Traduce lo que el usuario escribió en el buscador a un rubro conocido. */
export function resolverRubroDesdeTexto(entrada: string): Rubro {
  const texto = normalizar(entrada);
  if (!texto) return "otro";

  for (const rubro of RUBROS) {
    if (rubro.id === "otro") continue;
    for (const sinonimo of rubro.sinonimos) {
      if (texto.includes(normalizar(sinonimo))) return rubro.id;
    }
  }
  return "otro";
}

/**
 * Clasifica un negocio a partir de las categorías que devolvió el provider.
 * Cae a `respaldo` (el rubro que pidió el usuario) cuando no reconoce nada.
 */
export function clasificarRubro(
  categorias: string[],
  respaldo: Rubro = "otro",
): Rubro {
  const texto = normalizar(categorias.join(" "));
  if (!texto) return respaldo;

  for (const rubro of RUBROS) {
    if (rubro.id === "otro") continue;
    const pistas = [...rubro.placesTypes, ...rubro.sinonimos];
    for (const pista of pistas) {
      if (texto.includes(normalizar(pista))) return rubro.id;
    }
  }
  return respaldo;
}
