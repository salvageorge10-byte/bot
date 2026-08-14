"use client";

import { LoaderCircle, Search } from "lucide-react";
import { useState } from "react";
import { RUBROS } from "@/lib/rubros";
import type { ParametrosBusqueda } from "@/lib/types";

const SUGERENCIAS: Array<{ rubro: string; ubicacion: string }> = [
  { rubro: "Restaurante", ubicacion: "Palermo, Buenos Aires" },
  { rubro: "Veterinaria", ubicacion: "Rosario, Santa Fe" },
  { rubro: "Peluquería", ubicacion: "Córdoba Capital" },
  { rubro: "Gimnasio", ubicacion: "La Plata, Buenos Aires" },
  { rubro: "Inmobiliaria", ubicacion: "Mar del Plata" },
];

interface Props {
  cargando: boolean;
  onBuscar: (parametros: ParametrosBusqueda) => void;
  valoresIniciales?: { rubro: string; ubicacion: string };
}

export function PanelBusqueda({ cargando, onBuscar, valoresIniciales }: Props) {
  const [rubro, setRubro] = useState(valoresIniciales?.rubro ?? "Restaurante");
  const [ubicacion, setUbicacion] = useState(valoresIniciales?.ubicacion ?? "");
  const [cantidad, setCantidad] = useState(20);

  const puedeBuscar = ubicacion.trim().length > 1 && rubro.trim().length > 1;

  function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!puedeBuscar || cargando) return;
    onBuscar({ rubro: rubro.trim(), ubicacion: ubicacion.trim(), cantidad });
  }

  return (
    <section className="tarjeta buscador anim-surgir">
      <form onSubmit={enviar}>
        <div className="buscador-grid">
          <div className="campo">
            <label className="rotulo" htmlFor="campo-rubro">
              Rubro
            </label>
            <input
              id="campo-rubro"
              className="entrada"
              list="lista-rubros"
              value={rubro}
              onChange={(e) => setRubro(e.target.value)}
              placeholder="Restaurante, veterinaria…"
              autoComplete="off"
            />
            <datalist id="lista-rubros">
              {RUBROS.filter((r) => r.id !== "otro").map((r) => (
                <option key={r.id} value={r.etiqueta} />
              ))}
            </datalist>
          </div>

          <div className="campo">
            <label className="rotulo" htmlFor="campo-ubicacion">
              Ubicación
            </label>
            <input
              id="campo-ubicacion"
              className="entrada"
              value={ubicacion}
              onChange={(e) => setUbicacion(e.target.value)}
              placeholder="Barrio, ciudad o zona"
              autoComplete="off"
            />
          </div>

          <div className="campo">
            <label className="rotulo" htmlFor="campo-cantidad">
              Cantidad
            </label>
            <select
              id="campo-cantidad"
              className="selector"
              value={cantidad}
              onChange={(e) => setCantidad(Number(e.target.value))}
            >
              {[10, 20, 30, 40, 60].map((n) => (
                <option key={n} value={n}>
                  {n} resultados
                </option>
              ))}
            </select>
          </div>

          <div className="campo campo-accion">
            <button
              type="submit"
              className="btn btn-primario"
              disabled={!puedeBuscar || cargando}
              style={{ height: "42px" }}
            >
              {cargando ? (
                <>
                  <LoaderCircle size={15} className="girando" />
                  Buscando…
                </>
              ) : (
                <>
                  <Search size={15} />
                  Buscar potenciales clientes
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      <div className="sugerencias">
        <span
          className="rotulo"
          style={{ margin: 0, alignSelf: "center", marginRight: "0.25rem" }}
        >
          Probá con
        </span>
        {SUGERENCIAS.map((s) => (
          <button
            key={`${s.rubro}-${s.ubicacion}`}
            type="button"
            className="chip-sugerencia"
            disabled={cargando}
            onClick={() => {
              setRubro(s.rubro);
              setUbicacion(s.ubicacion);
            }}
          >
            {s.rubro} · {s.ubicacion}
          </button>
        ))}
      </div>
    </section>
  );
}
