"use client";

import {
  Check,
  Copy,
  ExternalLink,
  Info,
  LoaderCircle,
  MapPin,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { etiquetaRubro } from "@/lib/rubros";
import { ETIQUETAS_NIVEL } from "@/lib/scoring";
import { urlInstagram } from "@/lib/social";
import { enlaceWhatsapp } from "@/lib/telefono";
import type {
  EstadoGuardado,
  EstadoProspecto,
  Prospecto,
  RespuestaMensajes,
  TonoMensaje,
} from "@/lib/types";
import { BotonEstrella, Dato, SelectorEstado } from "./insignias";

interface Props {
  prospecto: Prospecto;
  guardado: EstadoGuardado | undefined;
  onCerrar: () => void;
  onCambiarEstado: (id: string, estado: EstadoProspecto) => void;
  onAlternarFavorito: (id: string) => void;
  onGuardarMensaje: (id: string, mensaje: string | null) => void;
  onGuardarNotas: (id: string, notas: string) => void;
}

type RespuestaGenerador = RespuestaMensajes & { analisis: string | null };

export function PanelProspecto({
  prospecto,
  guardado,
  onCerrar,
  onCambiarEstado,
  onAlternarFavorito,
  onGuardarMensaje,
  onGuardarNotas,
}: Props) {
  const [generando, setGenerando] = useState(false);
  const [resultado, setResultado] = useState<RespuestaGenerador | null>(null);
  const [errorGenerar, setErrorGenerar] = useState<string | null>(null);
  const [tono, setTono] = useState<TonoMensaje>("profesional");
  const [copiado, setCopiado] = useState(false);
  const [notas, setNotas] = useState(guardado?.notas ?? "");

  const panelRef = useRef<HTMLDivElement>(null);

  // El componente se remonta al cambiar de prospecto (lleva `key` en el
  // dashboard), así que el estado de arriba ya arranca limpio: no hace falta
  // un efecto que lo resetee. Acá solo movemos el foco al panel recién abierto.
  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  // Escape cierra el panel.
  useEffect(() => {
    function alTeclado(evento: KeyboardEvent) {
      if (evento.key === "Escape") onCerrar();
    }
    window.addEventListener("keydown", alTeclado);
    return () => window.removeEventListener("keydown", alTeclado);
  }, [onCerrar]);

  const { emoji, texto: textoNivel } = ETIQUETAS_NIVEL[prospecto.scoring.nivel];
  const factoresQueSuman = prospecto.scoring.factores.filter(
    (f) => f.puntos > 0,
  );
  const factoresNeutros = prospecto.scoring.factores.filter(
    (f) => f.puntos === 0,
  );

  const varianteActiva =
    resultado?.variantes.find((v) => v.tono === tono) ??
    resultado?.variantes[0] ??
    null;

  async function generar() {
    setGenerando(true);
    setErrorGenerar(null);
    setCopiado(false);

    try {
      const respuesta = await fetch("/api/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prospecto }),
      });

      const datos = (await respuesta.json()) as
        | RespuestaGenerador
        | { error: string };

      if (!respuesta.ok || "error" in datos) {
        setErrorGenerar(
          "error" in datos ? datos.error : "No se pudieron generar los mensajes.",
        );
        return;
      }

      setResultado(datos);
      setTono(datos.variantes[0]?.tono ?? "profesional");
    } catch {
      setErrorGenerar("No se pudo contactar al servidor.");
    } finally {
      setGenerando(false);
    }
  }

  async function copiar() {
    if (!varianteActiva) return;
    try {
      await navigator.clipboard.writeText(varianteActiva.texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {
      setErrorGenerar(
        "El navegador bloqueó el portapapeles. Seleccioná el texto y copialo a mano.",
      );
    }
  }

  const wa = enlaceWhatsapp(prospecto.telefonoInternacional);

  return (
    <>
      <button
        type="button"
        className="velo"
        aria-label="Cerrar panel"
        onClick={onCerrar}
      />

      <div
        className="panel"
        role="dialog"
        aria-modal="true"
        aria-label={`Perfil de ${prospecto.nombre}`}
        tabIndex={-1}
        ref={panelRef}
      >
        <header className="panel-cabecera">
          <BotonEstrella
            activa={guardado?.favorito ?? false}
            nombre={prospecto.nombre}
            onAlternar={() => onAlternarFavorito(prospecto.id)}
          />
          <div style={{ minWidth: 0 }}>
            <h2 className="panel-titulo">{prospecto.nombre}</h2>
            <p className="panel-subtitulo">
              {etiquetaRubro(prospecto.rubro)}
              {prospecto.zona ? ` · ${prospecto.zona}` : ""}
            </p>
          </div>
          <button
            type="button"
            className="btn-cerrar"
            onClick={onCerrar}
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </header>

        <div className="panel-cuerpo">
          {/* ── Score ── */}
          <section className="panel-seccion">
            <div className="marcador-score">
              <span
                className={`marcador-numero ${prospecto.scoring.nivel}`}
                aria-hidden="true"
              >
                {prospecto.scoring.puntaje}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p className="marcador-nivel">
                  {emoji} {textoNivel}
                </p>
                <p className="marcador-sobre">
                  {prospecto.scoring.puntaje} sobre 100
                </p>
                <div
                  className="barra-score"
                  style={{ marginTop: "0.5rem" }}
                  role="img"
                  aria-label={`Puntaje ${prospecto.scoring.puntaje} de 100`}
                >
                  <span
                    className={prospecto.scoring.nivel}
                    style={{ width: `${prospecto.scoring.puntaje}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* ── Por qué es buen prospecto ── */}
          <section className="panel-seccion">
            <h3 className="rotulo" style={{ marginBottom: 0 }}>
              ¿Por qué este negocio es un buen prospecto?
            </h3>

            {resultado?.analisis && (
              <p
                className="aviso"
                style={{ borderColor: "var(--gold-line)" }}
              >
                <Sparkles size={14} className="aviso-icono" />
                <span>{resultado.analisis}</span>
              </p>
            )}

            <div className="lista-factores">
              {factoresQueSuman.map((factor) => (
                <div className="factor" key={factor.etiqueta}>
                  <span className="factor-puntos">+{factor.puntos}</span>
                  <span>
                    <span className="factor-etiqueta">{factor.etiqueta}</span>
                    <span className="factor-detalle">{factor.detalle}</span>
                  </span>
                </div>
              ))}
              {factoresNeutros.map((factor) => (
                <div className="factor nulo" key={factor.etiqueta}>
                  <span className="factor-puntos">0</span>
                  <span>
                    <span className="factor-etiqueta">{factor.etiqueta}</span>
                    <span className="factor-detalle">{factor.detalle}</span>
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* ── Datos encontrados ── */}
          <section className="panel-seccion">
            <h3 className="rotulo" style={{ marginBottom: 0 }}>
              Datos encontrados
            </h3>
            <div className="datos-lista">
              <div className="dato-fila">
                <span className="dato-clave">Dirección</span>
                <span className="dato-valor">
                  <Dato valor={prospecto.direccion} />
                </span>
              </div>
              <div className="dato-fila">
                <span className="dato-clave">Teléfono</span>
                <span className="dato-valor">
                  {prospecto.telefono ? (
                    wa ? (
                      <a
                        className="enlace-dato enlace-wa"
                        href={wa}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {prospecto.telefono} · abrir WhatsApp
                      </a>
                    ) : (
                      prospecto.telefono
                    )
                  ) : (
                    <span className="dato-vacio">No encontrado</span>
                  )}
                </span>
              </div>
              <div className="dato-fila">
                <span className="dato-clave">Instagram</span>
                <span className="dato-valor">
                  {prospecto.instagram ? (
                    <a
                      className="enlace-dato"
                      href={urlInstagram(prospecto.instagram)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      @{prospecto.instagram} <ExternalLink size={11} />
                    </a>
                  ) : (
                    <span className="dato-vacio">No encontrado</span>
                  )}
                </span>
              </div>
              <div className="dato-fila">
                <span className="dato-clave">Seguidores</span>
                <span className="dato-valor">
                  {prospecto.seguidoresInstagram != null ? (
                    prospecto.seguidoresInstagram.toLocaleString("es-AR")
                  ) : (
                    <span className="dato-vacio">No encontrado</span>
                  )}
                </span>
              </div>
              <div className="dato-fila">
                <span className="dato-clave">Sitio web</span>
                <span className="dato-valor">
                  {prospecto.sitioWeb ? (
                    <a
                      className="enlace-dato"
                      href={prospecto.sitioWeb}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {prospecto.sitioWeb} <ExternalLink size={11} />
                    </a>
                  ) : (
                    <span className="dato-vacio">No tiene</span>
                  )}
                </span>
              </div>
              {prospecto.mapsUrl && (
                <div className="dato-fila">
                  <span className="dato-clave">Maps</span>
                  <span className="dato-valor">
                    <a
                      className="enlace-dato"
                      href={prospecto.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MapPin size={12} /> Ver en Google Maps
                    </a>
                  </span>
                </div>
              )}
              {prospecto.rating != null && (
                <div className="dato-fila">
                  <span className="dato-clave">Google</span>
                  <span className="dato-valor">
                    {prospecto.rating} ★ · {prospecto.cantidadResenas ?? 0}{" "}
                    reseñas
                  </span>
                </div>
              )}
              <div className="dato-fila">
                <span className="dato-clave">Descripción</span>
                <span className="dato-valor">
                  <Dato valor={prospecto.descripcion} />
                </span>
              </div>
              <div className="dato-fila">
                <span className="dato-clave">Fuente</span>
                <span className="dato-valor">
                  {prospecto.fuente === "google-places"
                    ? "Google Places"
                    : "OpenStreetMap"}
                </span>
              </div>
            </div>
          </section>

          {/* ── Auditoría del sitio ── */}
          {prospecto.auditoria && (
            <section className="panel-seccion">
              <h3 className="rotulo" style={{ marginBottom: 0 }}>
                Auditoría del sitio actual
              </h3>
              {prospecto.auditoria.problemas.length === 0 ? (
                <p className="aviso">
                  <Info size={14} className="aviso-icono" />
                  <span>
                    El sitio responde, usa HTTPS y está adaptado a celulares. No
                    detectamos problemas técnicos evidentes.
                  </span>
                </p>
              ) : (
                <ul className="lista-factores">
                  {prospecto.auditoria.problemas.map((problema) => (
                    <li className="factor" key={problema}>
                      <span
                        className="factor-puntos"
                        style={{ color: "var(--medio)" }}
                      >
                        ⚠
                      </span>
                      <span className="factor-etiqueta">{problema}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* ── Generador de mensajes ── */}
          <section className="panel-seccion">
            <h3 className="rotulo" style={{ marginBottom: 0 }}>
              Mensaje de contacto
            </h3>

            {!resultado && !generando && (
              <>
                <p className="nota-generador">
                  Genera tres variantes con los datos reales del negocio. Nada se
                  envía a ninguna plataforma: el mensaje queda acá para que lo
                  copies y lo mandes vos cuando quieras.
                </p>
                <button
                  type="button"
                  className="btn btn-primario"
                  onClick={generar}
                >
                  <Sparkles size={15} />
                  Generar mensaje
                </button>
              </>
            )}

            {generando && (
              <div className="mensaje-caja" aria-busy="true">
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    color: "var(--text-low)",
                  }}
                >
                  <LoaderCircle size={14} className="girando" />
                  Escribiendo las tres variantes…
                </span>
              </div>
            )}

            {errorGenerar && (
              <p className="aviso error">
                <Info size={14} className="aviso-icono" />
                <span>{errorGenerar}</span>
              </p>
            )}

            {resultado && !generando && (
              <>
                <div className="pestanias" role="tablist">
                  {resultado.variantes.map((variante) => (
                    <button
                      key={variante.tono}
                      type="button"
                      role="tab"
                      className="pestania"
                      aria-selected={tono === variante.tono}
                      onClick={() => {
                        setTono(variante.tono);
                        setCopiado(false);
                      }}
                    >
                      {variante.titulo}
                    </button>
                  ))}
                </div>

                <div className="mensaje-caja">{varianteActiva?.texto}</div>

                {resultado.generadoPor === "plantilla" &&
                  resultado.advertencia && (
                    <p className="aviso">
                      <Info size={14} className="aviso-icono" />
                      <span>{resultado.advertencia}</span>
                    </p>
                  )}

                <div className="mensaje-acciones">
                  <button
                    type="button"
                    className="btn btn-primario btn-chico"
                    onClick={copiar}
                  >
                    {copiado ? <Check size={14} /> : <Copy size={14} />}
                    {copiado ? "Copiado" : "Copiar mensaje"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secundario btn-chico"
                    onClick={() =>
                      onGuardarMensaje(
                        prospecto.id,
                        varianteActiva?.texto ?? null,
                      )
                    }
                  >
                    Guardar para el CSV
                  </button>
                  <button
                    type="button"
                    className="btn btn-fantasma btn-chico"
                    onClick={generar}
                  >
                    Regenerar
                  </button>
                </div>

                {guardado?.mensajeGuardado && (
                  <p className="nota-generador">
                    Hay un mensaje guardado para este prospecto: se va a exportar
                    en el CSV.
                  </p>
                )}
              </>
            )}
          </section>

          {/* ── Estado y notas ── */}
          <section className="panel-seccion">
            <h3 className="rotulo" style={{ marginBottom: 0 }}>
              Seguimiento
            </h3>
            <SelectorEstado
              valor={guardado?.estado ?? "sin-contactar"}
              onCambiar={(estado) => onCambiarEstado(prospecto.id, estado)}
            />
            <textarea
              className="area-notas"
              value={notas}
              placeholder="Notas: cuándo lo contactaste, qué te respondió…"
              onChange={(e) => setNotas(e.target.value)}
              onBlur={() => onGuardarNotas(prospecto.id, notas)}
            />
          </section>
        </div>
      </div>
    </>
  );
}
