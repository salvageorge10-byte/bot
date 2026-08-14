import { NextResponse } from "next/server";
import { enLotes } from "@/lib/fetch-con-limite";
import { buscarNegocios, ErrorProveedor } from "@/lib/providers";
import { calcularScore } from "@/lib/scoring";
import { auditarSitio } from "@/lib/site-audit";
import type {
  AuditoriaSitio,
  ParametrosBusqueda,
  Prospecto,
  RespuestaBusqueda,
} from "@/lib/types";

/**
 * POST /api/search
 *
 * Orquesta el pipeline completo:
 *   provider → auditoría del sitio → extracción de Instagram → scoring
 *
 * Todo pasa por el servidor. Las API keys nunca salen de acá.
 */

export const runtime = "nodejs";
/** Auditar 20 sitios ajenos lleva su tiempo. */
export const maxDuration = 120;

const CANTIDAD_MINIMA = 1;
const CANTIDAD_MAXIMA = 60;
/** Cuántos sitios auditamos en paralelo. */
const LOTE_AUDITORIA = 6;

interface CuerpoPeticion {
  rubro?: unknown;
  ubicacion?: unknown;
  cantidad?: unknown;
}

function validar(cuerpo: CuerpoPeticion):
  | { ok: true; parametros: ParametrosBusqueda }
  | { ok: false; error: string } {
  const rubro = typeof cuerpo.rubro === "string" ? cuerpo.rubro.trim() : "";
  const ubicacion =
    typeof cuerpo.ubicacion === "string" ? cuerpo.ubicacion.trim() : "";

  if (!rubro) return { ok: false, error: "Falta indicar el rubro." };
  if (!ubicacion) return { ok: false, error: "Falta indicar la ubicación." };
  if (rubro.length > 80 || ubicacion.length > 120) {
    return { ok: false, error: "El rubro o la ubicación son demasiado largos." };
  }

  const cantidadCruda = Number(cuerpo.cantidad);
  const cantidad = Number.isFinite(cantidadCruda)
    ? Math.min(CANTIDAD_MAXIMA, Math.max(CANTIDAD_MINIMA, Math.trunc(cantidadCruda)))
    : 20;

  return { ok: true, parametros: { rubro, ubicacion, cantidad } };
}

export async function POST(request: Request) {
  let cuerpo: CuerpoPeticion;
  try {
    cuerpo = (await request.json()) as CuerpoPeticion;
  } catch {
    return NextResponse.json(
      { error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

  const validacion = validar(cuerpo);
  if (!validacion.ok) {
    return NextResponse.json({ error: validacion.error }, { status: 400 });
  }

  const { parametros } = validacion;

  let negocios;
  let fuente;
  const advertencias: string[] = [];

  try {
    const resultado = await buscarNegocios(parametros);
    negocios = resultado.negocios;
    fuente = resultado.fuente;
    advertencias.push(...resultado.advertencias);
  } catch (error) {
    if (error instanceof ErrorProveedor) {
      return NextResponse.json(
        { error: error.message, sugerencia: error.sugerencia ?? null },
        { status: 502 },
      );
    }
    return NextResponse.json(
      { error: "Falló la búsqueda de negocios." },
      { status: 500 },
    );
  }

  if (negocios.length === 0) {
    const respuestaVacia: RespuestaBusqueda = {
      prospectos: [],
      fuente,
      advertencias: [
        ...advertencias,
        `No se encontraron negocios de "${parametros.rubro}" en "${parametros.ubicacion}".`,
      ],
      totalEncontrado: 0,
    };
    return NextResponse.json(respuestaVacia);
  }

  const buscadoEn = new Date().toISOString();

  // Auditamos los sitios en lotes: en paralelo total abriríamos demasiadas
  // conexiones simultáneas a servidores ajenos.
  const prospectos = await enLotes(
    negocios,
    LOTE_AUDITORIA,
    async (negocio): Promise<Prospecto> => {
      let auditoria: AuditoriaSitio | null = null;
      let instagram = negocio.instagram;

      if (negocio.sitioWeb) {
        try {
          const resultado = await auditarSitio(negocio.sitioWeb);
          auditoria = resultado.auditoria;
          // El link de Instagram del propio sitio del negocio: dato real,
          // no inventado. Solo lo usamos si el provider no lo trajo ya.
          if (!instagram && resultado.instagram) {
            instagram = resultado.instagram;
          }
        } catch {
          auditoria = null;
        }
      }

      const conDatos = { ...negocio, instagram };

      return {
        ...conDatos,
        auditoria,
        scoring: calcularScore(conDatos, auditoria),
        buscadoEn,
      };
    },
  );

  prospectos.sort((a, b) => b.scoring.puntaje - a.scoring.puntaje);

  const sinInstagram = prospectos.filter((p) => !p.instagram).length;
  if (sinInstagram > 0) {
    advertencias.push(
      `${sinInstagram} de ${prospectos.length} negocios quedaron sin Instagram. ` +
        "Solo se detecta cuando el negocio lo enlaza desde su propio sitio: " +
        "no existe API pública para buscar cuentas de terceros.",
    );
  }

  const respuesta: RespuestaBusqueda = {
    prospectos,
    fuente,
    advertencias,
    totalEncontrado: prospectos.length,
  };

  return NextResponse.json(respuesta);
}
