"use client";

// lucide 1.x ya no incluye iconos de marca: usamos AtSign para Instagram.
import { ArrowDown, ArrowUp, AtSign, Globe, MessageCircle } from "lucide-react";
import { etiquetaRubro } from "@/lib/rubros";
import { urlInstagram } from "@/lib/social";
import { enlaceTelefono, enlaceWhatsapp } from "@/lib/telefono";
import type { EstadoGuardado, EstadoProspecto, Prospecto } from "@/lib/types";
import { BotonEstrella, Dato, InsigniaScore, SelectorEstado } from "./insignias";

export type Orden = "score" | "nombre";

interface Props {
  prospectos: Prospecto[];
  estados: Record<string, EstadoGuardado>;
  seleccionado: string | null;
  orden: Orden;
  ordenDescendente: boolean;
  onAbrir: (prospecto: Prospecto) => void;
  onCambiarEstado: (id: string, estado: EstadoProspecto) => void;
  onAlternarFavorito: (id: string) => void;
  onOrdenar: (orden: Orden) => void;
}

/** Enlaces de contacto compartidos entre la tabla y las tarjetas de móvil. */
function CeldaWeb({ prospecto }: { prospecto: Prospecto }) {
  if (!prospecto.sitioWeb) {
    return <span className="dato-vacio">Sin web</span>;
  }

  const problemas = prospecto.auditoria?.problemas ?? [];
  let host: string;
  try {
    host = new URL(prospecto.sitioWeb).hostname.replace(/^www\./, "");
  } catch {
    host = prospecto.sitioWeb;
  }

  return (
    <a
      className="enlace-dato"
      href={prospecto.sitioWeb}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      title={
        problemas.length > 0
          ? `Problemas detectados: ${problemas.join(" · ")}`
          : "Sitio en buen estado"
      }
    >
      <Globe size={13} />
      <span
        style={{
          maxWidth: "13ch",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {host}
      </span>
      {problemas.length > 0 && (
        <span style={{ color: "var(--medio)", fontSize: "0.6875rem" }}>
          ⚠ {problemas.length}
        </span>
      )}
    </a>
  );
}

function CeldaInstagram({ prospecto }: { prospecto: Prospecto }) {
  if (!prospecto.instagram) {
    return <span className="dato-vacio">No encontrado</span>;
  }
  return (
    <a
      className="enlace-dato"
      href={urlInstagram(prospecto.instagram)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
    >
      <AtSign size={13} />
      {prospecto.instagram}
    </a>
  );
}

function CeldaTelefono({ prospecto }: { prospecto: Prospecto }) {
  if (!prospecto.telefono) {
    return <span className="dato-vacio">No encontrado</span>;
  }

  const wa = enlaceWhatsapp(prospecto.telefonoInternacional);
  const tel = enlaceTelefono(prospecto.telefono);

  if (wa) {
    return (
      <a
        className="enlace-dato enlace-wa"
        href={wa}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        title="Abrir chat de WhatsApp"
      >
        <MessageCircle size={13} />
        {prospecto.telefono}
      </a>
    );
  }

  return (
    <a
      className="enlace-dato"
      href={tel ?? "#"}
      onClick={(e) => e.stopPropagation()}
    >
      {prospecto.telefono}
    </a>
  );
}

export function TablaProspectos({
  prospectos,
  estados,
  seleccionado,
  orden,
  ordenDescendente,
  onAbrir,
  onCambiarEstado,
  onAlternarFavorito,
  onOrdenar,
}: Props) {
  const FlechaOrden = ordenDescendente ? ArrowDown : ArrowUp;

  return (
    <>
      {/* Escritorio */}
      <div className="tabla-envoltorio anim-surgir">
        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr>
                <th style={{ width: 34 }}>
                  <span className="sr-only">Favorito</span>
                </th>
                <th
                  className="orden"
                  onClick={() => onOrdenar("nombre")}
                  scope="col"
                >
                  Negocio{" "}
                  {orden === "nombre" && (
                    <FlechaOrden
                      size={11}
                      style={{ display: "inline", verticalAlign: "middle" }}
                    />
                  )}
                </th>
                <th scope="col">Rubro</th>
                <th scope="col">Zona</th>
                <th scope="col">Instagram</th>
                <th scope="col">Web</th>
                <th scope="col">WhatsApp / Teléfono</th>
                <th
                  className="orden"
                  onClick={() => onOrdenar("score")}
                  scope="col"
                >
                  Score{" "}
                  {orden === "score" && (
                    <FlechaOrden
                      size={11}
                      style={{ display: "inline", verticalAlign: "middle" }}
                    />
                  )}
                </th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {prospectos.map((prospecto) => {
                const guardado = estados[prospecto.id];
                return (
                  <tr
                    key={prospecto.id}
                    className={seleccionado === prospecto.id ? "activa" : ""}
                    onClick={() => onAbrir(prospecto)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onAbrir(prospecto);
                      }
                    }}
                  >
                    <td>
                      <BotonEstrella
                        activa={guardado?.favorito ?? false}
                        nombre={prospecto.nombre}
                        onAlternar={() => onAlternarFavorito(prospecto.id)}
                      />
                    </td>
                    <td className="celda-negocio">
                      <span className="negocio-nombre">{prospecto.nombre}</span>
                      {prospecto.direccion && (
                        <span className="negocio-meta">
                          {prospecto.direccion}
                        </span>
                      )}
                    </td>
                    <td>{etiquetaRubro(prospecto.rubro)}</td>
                    <td>
                      <Dato valor={prospecto.zona} />
                    </td>
                    <td>
                      <CeldaInstagram prospecto={prospecto} />
                    </td>
                    <td>
                      <CeldaWeb prospecto={prospecto} />
                    </td>
                    <td>
                      <CeldaTelefono prospecto={prospecto} />
                    </td>
                    <td>
                      <InsigniaScore
                        puntaje={prospecto.scoring.puntaje}
                        nivel={prospecto.scoring.nivel}
                      />
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <SelectorEstado
                        valor={guardado?.estado ?? "sin-contactar"}
                        onCambiar={(estado) =>
                          onCambiarEstado(prospecto.id, estado)
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Móvil */}
      <div className="lista-tarjetas">
        {prospectos.map((prospecto) => {
          const guardado = estados[prospecto.id];
          return (
            <article
              key={prospecto.id}
              className="tarjeta-prospecto anim-surgir"
              onClick={() => onAbrir(prospecto)}
            >
              <div className="tarjeta-cabecera">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <span className="negocio-nombre">{prospecto.nombre}</span>
                  <span className="negocio-meta">
                    {etiquetaRubro(prospecto.rubro)}
                    {prospecto.zona ? ` · ${prospecto.zona}` : ""}
                  </span>
                </div>
                <InsigniaScore
                  puntaje={prospecto.scoring.puntaje}
                  nivel={prospecto.scoring.nivel}
                />
                <BotonEstrella
                  activa={guardado?.favorito ?? false}
                  nombre={prospecto.nombre}
                  onAlternar={() => onAlternarFavorito(prospecto.id)}
                />
              </div>

              <div className="tarjeta-cuerpo">
                <span className="tarjeta-dato">
                  <strong>Web:</strong> <CeldaWeb prospecto={prospecto} />
                </span>
                <span className="tarjeta-dato">
                  <strong>IG:</strong>{" "}
                  <CeldaInstagram prospecto={prospecto} />
                </span>
                <span className="tarjeta-dato">
                  <strong>Tel:</strong> <CeldaTelefono prospecto={prospecto} />
                </span>
              </div>

              <div
                style={{ marginTop: "0.625rem" }}
                onClick={(e) => e.stopPropagation()}
              >
                <SelectorEstado
                  valor={guardado?.estado ?? "sin-contactar"}
                  onCambiar={(estado) => onCambiarEstado(prospecto.id, estado)}
                />
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
