"use client";

import { Download, Info, Radar, Star, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { descargarCsv, generarCsv, nombreArchivoCsv } from "@/lib/csv";
import {
  guardarBusqueda,
  limpiarTodo,
  mutarEstado,
  useAlmacen,
} from "@/lib/storage";
import type {
  EstadoProspecto,
  ParametrosBusqueda,
  RespuestaBusqueda,
} from "@/lib/types";
import { PanelBusqueda } from "./panel-busqueda";
import { PanelProspecto } from "./panel-prospecto";
import { Sidebar, type Vista } from "./sidebar";
import { TablaProspectos, type Orden } from "./tabla-prospectos";

type Filtro = "todos" | "alto" | "medio" | "bajo" | "sin-web" | "con-instagram";

const FILTROS: Array<{ id: Filtro; etiqueta: string }> = [
  { id: "todos", etiqueta: "Todos" },
  { id: "alto", etiqueta: "🔥 Alto" },
  { id: "medio", etiqueta: "🟡 Medio" },
  { id: "bajo", etiqueta: "⚪ Bajo" },
  { id: "sin-web", etiqueta: "Sin web" },
  { id: "con-instagram", etiqueta: "Con Instagram" },
];

export function Dashboard() {
  // Todo lo persistido sale del almacén: no hay copia local que se desfase.
  const almacen = useAlmacen();
  const estados = almacen.estados;
  const prospectos = useMemo(
    () => almacen.busqueda?.prospectos ?? [],
    [almacen.busqueda],
  );
  const busqueda = {
    rubro: almacen.busqueda?.rubro ?? "",
    ubicacion: almacen.busqueda?.ubicacion ?? "",
  };

  const [vista, setVista] = useState<Vista>("buscar");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<{
    mensaje: string;
    sugerencia?: string | null;
  } | null>(null);
  const [advertencias, setAdvertencias] = useState<string[]>([]);

  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [textoFiltro, setTextoFiltro] = useState("");
  const [orden, setOrden] = useState<Orden>("score");
  const [ordenDescendente, setOrdenDescendente] = useState(true);
  const [seleccionado, setSeleccionado] = useState<string | null>(null);

  const [servicios, setServicios] = useState<{
    googlePlaces: boolean;
    claude: boolean;
  } | null>(null);

  // Único efecto de la pantalla: preguntar qué servicios están configurados.
  useEffect(() => {
    let vigente = true;

    fetch("/api/status")
      .then((r) => r.json())
      .then((datos) => {
        if (vigente) setServicios(datos);
      })
      .catch(() => {
        if (vigente) setServicios({ googlePlaces: false, claude: false });
      });

    return () => {
      vigente = false;
    };
  }, []);

  const buscar = useCallback(async (parametros: ParametrosBusqueda) => {
    setCargando(true);
    setError(null);
    setAdvertencias([]);
    setSeleccionado(null);
    setFiltro("todos");
    setTextoFiltro("");

    try {
      const respuesta = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parametros),
      });

      const datos = (await respuesta.json()) as
        | RespuestaBusqueda
        | { error: string; sugerencia?: string | null };

      if (!respuesta.ok || "error" in datos) {
        setError({
          mensaje:
            "error" in datos ? datos.error : "La búsqueda falló sin detalle.",
          sugerencia: "sugerencia" in datos ? datos.sugerencia : null,
        });
        return;
      }

      setAdvertencias(datos.advertencias);
      setVista("prospectos");

      guardarBusqueda({
        prospectos: datos.prospectos,
        rubro: parametros.rubro,
        ubicacion: parametros.ubicacion,
        fecha: new Date().toISOString(),
      });
    } catch {
      setError({
        mensaje: "No se pudo contactar al servidor.",
        sugerencia: "Verificá que la aplicación esté corriendo.",
      });
    } finally {
      setCargando(false);
    }
  }, []);

  const cambiarEstado = useCallback((id: string, estado: EstadoProspecto) => {
    mutarEstado(id, { estado });
  }, []);

  const alternarFavorito = useCallback(
    (id: string) => {
      mutarEstado(id, { favorito: !(estados[id]?.favorito ?? false) });
    },
    [estados],
  );

  const guardarMensaje = useCallback((id: string, mensaje: string | null) => {
    mutarEstado(id, { mensajeGuardado: mensaje });
  }, []);

  const guardarNotas = useCallback((id: string, notas: string) => {
    mutarEstado(id, { notas: notas.trim() || null });
  }, []);

  // --- Derivados -----------------------------------------------------------

  const favoritos = useMemo(
    () => prospectos.filter((p) => estados[p.id]?.favorito),
    [prospectos, estados],
  );

  const baseVista = vista === "guardados" ? favoritos : prospectos;

  const conteos = useMemo(
    () => ({
      todos: baseVista.length,
      alto: baseVista.filter((p) => p.scoring.nivel === "alto").length,
      medio: baseVista.filter((p) => p.scoring.nivel === "medio").length,
      bajo: baseVista.filter((p) => p.scoring.nivel === "bajo").length,
      "sin-web": baseVista.filter((p) => !p.sitioWeb).length,
      "con-instagram": baseVista.filter((p) => Boolean(p.instagram)).length,
    }),
    [baseVista],
  );

  const visibles = useMemo(() => {
    let lista = [...baseVista];

    switch (filtro) {
      case "alto":
      case "medio":
      case "bajo":
        lista = lista.filter((p) => p.scoring.nivel === filtro);
        break;
      case "sin-web":
        lista = lista.filter((p) => !p.sitioWeb);
        break;
      case "con-instagram":
        lista = lista.filter((p) => Boolean(p.instagram));
        break;
    }

    const texto = textoFiltro.trim().toLowerCase();
    if (texto) {
      lista = lista.filter(
        (p) =>
          p.nombre.toLowerCase().includes(texto) ||
          (p.zona ?? "").toLowerCase().includes(texto) ||
          (p.direccion ?? "").toLowerCase().includes(texto),
      );
    }

    lista.sort((a, b) => {
      const comparacion =
        orden === "score"
          ? a.scoring.puntaje - b.scoring.puntaje
          : a.nombre.localeCompare(b.nombre, "es");
      return ordenDescendente ? -comparacion : comparacion;
    });

    return lista;
  }, [baseVista, filtro, textoFiltro, orden, ordenDescendente]);

  const contactados = useMemo(
    () =>
      prospectos.filter((p) => {
        const estado = estados[p.id]?.estado;
        return estado && estado !== "sin-contactar";
      }).length,
    [prospectos, estados],
  );

  const prospectoAbierto = seleccionado
    ? (prospectos.find((p) => p.id === seleccionado) ?? null)
    : null;

  function ordenarPor(nuevo: Orden) {
    if (nuevo === orden) {
      setOrdenDescendente((v) => !v);
    } else {
      setOrden(nuevo);
      setOrdenDescendente(nuevo === "score");
    }
  }

  function exportar() {
    if (visibles.length === 0) return;
    descargarCsv(
      generarCsv(visibles, estados),
      nombreArchivoCsv(busqueda.rubro, busqueda.ubicacion),
    );
  }

  function borrarTodo() {
    if (
      !window.confirm(
        "Esto borra los prospectos guardados, sus estados, favoritos y notas de este navegador. ¿Seguro?",
      )
    ) {
      return;
    }
    limpiarTodo();
    setSeleccionado(null);
    setAdvertencias([]);
    setVista("buscar");
  }

  const tituloVista =
    vista === "buscar"
      ? "Buscar prospectos"
      : vista === "guardados"
        ? "Mis prospectos"
        : "Prospectos";

  return (
    <div className="app">
      <Sidebar
        vista={vista}
        onCambiarVista={setVista}
        totalProspectos={prospectos.length}
        totalGuardados={favoritos.length}
        estadoServicios={servicios}
      />

      <main className="principal">
        <header className="topbar">
          <div>
            <h1 className="topbar-titulo">{tituloVista}</h1>
            {busqueda.ubicacion && (
              <p className="topbar-sub">
                {busqueda.rubro} · {busqueda.ubicacion} · {prospectos.length}{" "}
                resultados
              </p>
            )}
          </div>

          <div className="topbar-acciones">
            {prospectos.length > 0 && (
              <>
                <button
                  type="button"
                  className="btn btn-fantasma btn-chico"
                  onClick={borrarTodo}
                  title="Borrar todo lo guardado en este navegador"
                >
                  <Trash2 size={14} />
                  Limpiar
                </button>
                <button
                  type="button"
                  className="btn btn-secundario btn-chico"
                  onClick={exportar}
                  disabled={visibles.length === 0}
                >
                  <Download size={14} />
                  Exportar CSV ({visibles.length})
                </button>
              </>
            )}
          </div>
        </header>

        <div className="contenido">
          {vista === "buscar" && (
            <PanelBusqueda
              cargando={cargando}
              onBuscar={buscar}
              valoresIniciales={
                busqueda.ubicacion
                  ? { rubro: busqueda.rubro, ubicacion: busqueda.ubicacion }
                  : undefined
              }
            />
          )}

          {error && (
            <div className="aviso error anim-surgir">
              <Info size={15} className="aviso-icono" />
              <span>
                <strong style={{ color: "var(--text-hi)" }}>
                  {error.mensaje}
                </strong>
                {error.sugerencia && (
                  <>
                    <br />
                    {error.sugerencia}
                  </>
                )}
              </span>
            </div>
          )}

          {cargando && (
            <div className="tarjeta" style={{ padding: "1.25rem" }}>
              <p
                className="rotulo"
                style={{ marginBottom: "0.875rem", color: "var(--gold)" }}
              >
                Buscando negocios y auditando sus sitios
              </p>
              <div
                style={{ display: "flex", flexDirection: "column", gap: "8px" }}
              >
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="esqueleto"
                    style={{ animationDelay: `${i * 0.09}s` }}
                  />
                ))}
              </div>
            </div>
          )}

          {!cargando && prospectos.length > 0 && (
            <>
              <section className="kpis anim-surgir">
                <div className="kpi">
                  <p className="kpi-valor">{prospectos.length}</p>
                  <p className="kpi-etiqueta">Prospectos</p>
                </div>
                <div className="kpi" style={{ ["--acento" as string]: "var(--alto)" }}>
                  <p className="kpi-valor">
                    {prospectos.filter((p) => p.scoring.nivel === "alto").length}
                  </p>
                  <p className="kpi-etiqueta">🔥 Potencial alto</p>
                </div>
                <div className="kpi" style={{ ["--acento" as string]: "var(--gold)" }}>
                  <p className="kpi-valor">
                    {prospectos.filter((p) => !p.sitioWeb).length}
                  </p>
                  <p className="kpi-etiqueta">Sin sitio web</p>
                </div>
                <div
                  className="kpi"
                  style={{ ["--acento" as string]: "var(--e-contactado)" }}
                >
                  <p className="kpi-valor">{contactados}</p>
                  <p className="kpi-etiqueta">Contactados</p>
                </div>
                <div
                  className="kpi"
                  style={{ ["--acento" as string]: "var(--e-cliente)" }}
                >
                  <p className="kpi-valor">{favoritos.length}</p>
                  <p className="kpi-etiqueta">Guardados</p>
                </div>
              </section>

              {advertencias.length > 0 && (
                <div className="aviso anim-surgir">
                  <Info size={15} className="aviso-icono" />
                  <span>
                    {advertencias.map((advertencia, i) => (
                      <span key={i} style={{ display: "block" }}>
                        {advertencia}
                      </span>
                    ))}
                  </span>
                </div>
              )}

              <div className="filtros">
                {FILTROS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className="filtro"
                    aria-pressed={filtro === f.id}
                    onClick={() => setFiltro(f.id)}
                  >
                    {f.etiqueta}
                    <span className="conteo">{conteos[f.id]}</span>
                  </button>
                ))}
                <input
                  className="buscador-inline"
                  value={textoFiltro}
                  onChange={(e) => setTextoFiltro(e.target.value)}
                  placeholder="Filtrar por nombre o zona…"
                  aria-label="Filtrar prospectos por texto"
                />
              </div>

              {visibles.length > 0 ? (
                <TablaProspectos
                  prospectos={visibles}
                  estados={estados}
                  seleccionado={seleccionado}
                  orden={orden}
                  ordenDescendente={ordenDescendente}
                  onAbrir={(p) => setSeleccionado(p.id)}
                  onCambiarEstado={cambiarEstado}
                  onAlternarFavorito={alternarFavorito}
                  onOrdenar={ordenarPor}
                />
              ) : (
                <div className="tarjeta vacio">
                  <span className="vacio-glifo">
                    <Radar size={20} />
                  </span>
                  <p className="vacio-titulo">Ningún prospecto con ese filtro</p>
                  <p className="vacio-texto">
                    Probá con otro filtro o limpiá el campo de búsqueda.
                  </p>
                </div>
              )}
            </>
          )}

          {!cargando && prospectos.length === 0 && !error && (
            <div className="tarjeta vacio anim-surgir">
              <span className="vacio-glifo">
                <Radar size={20} />
              </span>
              <p className="vacio-titulo">Todavía no buscaste nada</p>
              <p className="vacio-texto">
                Elegí un rubro y una zona arriba. La herramienta busca los
                negocios, abre sus sitios para ver en qué estado están y los
                ordena por potencial.
              </p>
            </div>
          )}

          {!cargando &&
            vista === "guardados" &&
            prospectos.length > 0 &&
            favoritos.length === 0 && (
              <div className="tarjeta vacio anim-surgir">
                <span className="vacio-glifo">
                  <Star size={20} />
                </span>
                <p className="vacio-titulo">No guardaste ningún prospecto</p>
                <p className="vacio-texto">
                  Tocá la estrella de cualquier negocio para tenerlo a mano acá.
                </p>
              </div>
            )}
        </div>
      </main>

      {prospectoAbierto && (
        // La `key` remonta el panel al cambiar de prospecto: así se resetean
        // los mensajes generados y las notas sin un efecto de sincronización.
        <PanelProspecto
          key={prospectoAbierto.id}
          prospecto={prospectoAbierto}
          guardado={estados[prospectoAbierto.id]}
          onCerrar={() => setSeleccionado(null)}
          onCambiarEstado={cambiarEstado}
          onAlternarFavorito={alternarFavorito}
          onGuardarMensaje={guardarMensaje}
          onGuardarNotas={guardarNotas}
        />
      )}
    </div>
  );
}
