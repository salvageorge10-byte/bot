"use client";

import { Star } from "lucide-react";
import { ETIQUETAS_ESTADO, ORDEN_ESTADOS } from "@/lib/etiquetas";
import { ETIQUETAS_NIVEL } from "@/lib/scoring";
import type { EstadoProspecto, NivelPotencial } from "@/lib/types";

/** Piezas chicas que se repiten en la tabla, las tarjetas y el panel. */

export const COLOR_ESTADO: Record<EstadoProspecto, string> = {
  "sin-contactar": "var(--e-sin)",
  contactado: "var(--e-contactado)",
  respondio: "var(--e-respondio)",
  interesado: "var(--e-interesado)",
  cliente: "var(--e-cliente)",
  "no-interesado": "var(--e-no)",
};

export function InsigniaScore({
  puntaje,
  nivel,
}: {
  puntaje: number;
  nivel: NivelPotencial;
}) {
  const { emoji, texto } = ETIQUETAS_NIVEL[nivel];
  return (
    <span className={`insignia-score ${nivel}`} title={texto}>
      <span aria-hidden="true">{emoji}</span>
      {puntaje}
    </span>
  );
}

export function SelectorEstado({
  valor,
  onCambiar,
}: {
  valor: EstadoProspecto;
  onCambiar: (estado: EstadoProspecto) => void;
}) {
  return (
    <span
      className="pastilla-estado"
      style={{ position: "relative", padding: 0, border: 0, background: "none" }}
    >
      <span
        className="pastilla-estado"
        style={{ pointerEvents: "none", position: "relative" }}
      >
        <span
          className="punto-estado"
          style={{ background: COLOR_ESTADO[valor] }}
          aria-hidden="true"
        />
        {ETIQUETAS_ESTADO[valor]}
      </span>
      <select
        value={valor}
        onChange={(e) => onCambiar(e.target.value as EstadoProspecto)}
        onClick={(e) => e.stopPropagation()}
        aria-label="Cambiar estado del prospecto"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          opacity: 0,
          cursor: "pointer",
        }}
      >
        {ORDEN_ESTADOS.map((estado) => (
          <option key={estado} value={estado}>
            {ETIQUETAS_ESTADO[estado]}
          </option>
        ))}
      </select>
    </span>
  );
}

export function BotonEstrella({
  activa,
  onAlternar,
  nombre,
}: {
  activa: boolean;
  onAlternar: () => void;
  nombre: string;
}) {
  return (
    <button
      type="button"
      className={`btn-estrella${activa ? " activa" : ""}`}
      aria-pressed={activa}
      aria-label={
        activa
          ? `Quitar ${nombre} de mis prospectos`
          : `Guardar ${nombre} en mis prospectos`
      }
      onClick={(e) => {
        e.stopPropagation();
        onAlternar();
      }}
    >
      <Star size={15} fill={activa ? "currentColor" : "none"} />
    </button>
  );
}

/** Muestra el valor o "No encontrado". Nunca inventa un placeholder. */
export function Dato({ valor }: { valor: string | null | undefined }) {
  if (!valor) return <span className="dato-vacio">No encontrado</span>;
  return <>{valor}</>;
}
