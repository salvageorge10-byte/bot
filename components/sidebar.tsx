"use client";

import { Search, Sparkles, Star, Users } from "lucide-react";

export type Vista = "buscar" | "prospectos" | "guardados";

interface Props {
  vista: Vista;
  onCambiarVista: (vista: Vista) => void;
  totalProspectos: number;
  totalGuardados: number;
  estadoServicios: { googlePlaces: boolean; claude: boolean } | null;
}

export function Sidebar({
  vista,
  onCambiarVista,
  totalProspectos,
  totalGuardados,
  estadoServicios,
}: Props) {
  const items = [
    { id: "buscar" as const, etiqueta: "Buscar", icono: Search, conteo: null },
    {
      id: "prospectos" as const,
      etiqueta: "Prospectos",
      icono: Users,
      conteo: totalProspectos,
    },
    {
      id: "guardados" as const,
      etiqueta: "Guardados",
      icono: Star,
      conteo: totalGuardados,
    },
  ];

  return (
    <aside className="sidebar">
      <div className="marca">
        <span className="marca-glifo" aria-hidden="true">
          ZK
        </span>
        <span className="marca-texto">
          <span className="marca-nombre">ZEK.WEBS</span>
          <span className="marca-sub">Prospect</span>
        </span>
      </div>

      <nav className="nav" aria-label="Secciones">
        {items.map(({ id, etiqueta, icono: Icono, conteo }) => (
          <button
            key={id}
            type="button"
            className="nav-item"
            aria-current={vista === id ? "page" : undefined}
            onClick={() => onCambiarVista(id)}
          >
            <Icono size={15} />
            {etiqueta}
            {conteo !== null && conteo > 0 && (
              <span className="conteo">{conteo}</span>
            )}
          </button>
        ))}
      </nav>

      <div className="sidebar-pie">
        <span className="rotulo" style={{ paddingLeft: "0.625rem" }}>
          Servicios
        </span>

        <span className="estado-servicio">
          <span
            className={`punto ${estadoServicios?.googlePlaces ? "on" : "off"}`}
            aria-hidden="true"
          />
          Google Places
          <span style={{ marginLeft: "auto", opacity: 0.7 }}>
            {estadoServicios === null
              ? "…"
              : estadoServicios.googlePlaces
                ? "activo"
                : "OSM"}
          </span>
        </span>

        <span className="estado-servicio">
          <span
            className={`punto ${estadoServicios?.claude ? "on" : "off"}`}
            aria-hidden="true"
          />
          <Sparkles size={11} style={{ marginLeft: "-2px" }} />
          Claude
          <span style={{ marginLeft: "auto", opacity: 0.7 }}>
            {estadoServicios === null
              ? "…"
              : estadoServicios.claude
                ? "activo"
                : "plantillas"}
          </span>
        </span>
      </div>
    </aside>
  );
}
