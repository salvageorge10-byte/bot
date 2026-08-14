"use client";

import { useSyncExternalStore } from "react";
import type { EstadoGuardado, Prospecto } from "./types";

/**
 * Persistencia local de todo lo que el usuario agrega encima de un prospecto:
 * estado del pipeline, favorito, mensaje elegido, notas — y la última búsqueda.
 *
 * Está implementado como un external store de React en vez de un `useEffect`
 * que hidrata al montar. Tres razones:
 *
 *   1. No hay desajuste de hidratación: el servidor renderiza el snapshot
 *      vacío y React cambia al del navegador después de hidratar.
 *   2. Si el usuario tiene la herramienta abierta en dos pestañas, el evento
 *      `storage` las mantiene sincronizadas gratis.
 *   3. Los componentes no guardan una copia del estado persistido, así que no
 *      pueden quedar desfasados.
 *
 * Todo pasa por esta interfaz chica. Si mañana esto tiene que vivir en
 * Postgres o Supabase, se reemplaza este archivo y nada más.
 */

const CLAVE_ESTADOS = "zek.prospectos.estados.v1";
const CLAVE_BUSQUEDA = "zek.prospectos.busqueda.v1";

export interface UltimaBusqueda {
  prospectos: Prospecto[];
  rubro: string;
  ubicacion: string;
  fecha: string;
}

export interface Almacen {
  estados: Record<string, EstadoGuardado>;
  busqueda: UltimaBusqueda | null;
}

/** Snapshot del servidor: siempre el mismo objeto, para no romper la hidratación. */
const VACIO: Almacen = Object.freeze({
  estados: Object.freeze({}) as Record<string, EstadoGuardado>,
  busqueda: null,
});

let cache: Almacen | null = null;
const escuchas = new Set<() => void>();

function hayLocalStorage(): boolean {
  try {
    return typeof window !== "undefined" && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

function leerJson<T>(clave: string, porDefecto: T): T {
  if (!hayLocalStorage()) return porDefecto;
  try {
    const crudo = window.localStorage.getItem(clave);
    if (!crudo) return porDefecto;
    return JSON.parse(crudo) as T;
  } catch {
    return porDefecto;
  }
}

function escribirJson(clave: string, valor: unknown): boolean {
  if (!hayLocalStorage()) return false;
  try {
    window.localStorage.setItem(clave, JSON.stringify(valor));
    return true;
  } catch {
    // Cuota llena o modo privado: seguimos en memoria, no rompemos la app.
    return false;
  }
}

function leerDelDisco(): Almacen {
  return {
    estados: leerJson<Record<string, EstadoGuardado>>(CLAVE_ESTADOS, {}),
    busqueda: leerJson<UltimaBusqueda | null>(CLAVE_BUSQUEDA, null),
  };
}

function snapshot(): Almacen {
  if (!hayLocalStorage()) return VACIO;
  if (cache === null) cache = leerDelDisco();
  return cache;
}

function snapshotServidor(): Almacen {
  return VACIO;
}

function notificar(): void {
  for (const escucha of escuchas) escucha();
}

function suscribir(alCambiar: () => void): () => void {
  escuchas.add(alCambiar);

  // Otra pestaña tocó el almacenamiento: invalidamos y re-renderizamos.
  function alStorage(evento: StorageEvent) {
    if (evento.key === CLAVE_ESTADOS || evento.key === CLAVE_BUSQUEDA) {
      cache = null;
      notificar();
    }
  }

  window.addEventListener("storage", alStorage);

  return () => {
    escuchas.delete(alCambiar);
    window.removeEventListener("storage", alStorage);
  };
}

/**
 * Hook de lectura. Devuelve el estado persistido, ya hidratado.
 * Lleva prefijo `use` en inglés porque React lo exige para reconocerlo
 * como hook; el resto del código sigue en español.
 */
export function useAlmacen(): Almacen {
  return useSyncExternalStore(suscribir, snapshot, snapshotServidor);
}

export function estadoPorDefecto(): EstadoGuardado {
  return {
    estado: "sin-contactar",
    favorito: false,
    mensajeGuardado: null,
    notas: null,
    actualizadoEn: new Date().toISOString(),
  };
}

// --- Mutaciones -------------------------------------------------------------

export function mutarEstado(
  id: string,
  cambios: Partial<Omit<EstadoGuardado, "actualizadoEn">>,
): void {
  const actual = snapshot();
  const previo = actual.estados[id] ?? estadoPorDefecto();

  const estados: Record<string, EstadoGuardado> = {
    ...actual.estados,
    [id]: { ...previo, ...cambios, actualizadoEn: new Date().toISOString() },
  };

  cache = { ...actual, estados };
  escribirJson(CLAVE_ESTADOS, estados);
  notificar();
}

export function guardarBusqueda(busqueda: UltimaBusqueda): void {
  cache = { ...snapshot(), busqueda };
  escribirJson(CLAVE_BUSQUEDA, busqueda);
  notificar();
}

export function limpiarTodo(): void {
  cache = { estados: {}, busqueda: null };

  if (hayLocalStorage()) {
    try {
      window.localStorage.removeItem(CLAVE_ESTADOS);
      window.localStorage.removeItem(CLAVE_BUSQUEDA);
    } catch {
      // Sin acceso al almacenamiento: al menos limpiamos la memoria.
    }
  }

  notificar();
}

