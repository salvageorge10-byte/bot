import { NextResponse } from "next/server";
import { generarMensajes } from "@/lib/ai";
import type { Prospecto } from "@/lib/types";

/**
 * POST /api/message
 *
 * Recibe un prospecto y devuelve tres variantes de mensaje más un análisis
 * corto. Genera texto y nada más: no envía nada a Instagram, WhatsApp ni a
 * ninguna otra plataforma. El envío lo hace el usuario a mano, cuando quiere.
 */

export const runtime = "nodejs";
export const maxDuration = 90;

export async function POST(request: Request) {
  let cuerpo: { prospecto?: Prospecto };

  try {
    cuerpo = (await request.json()) as { prospecto?: Prospecto };
  } catch {
    return NextResponse.json(
      { error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

  const prospecto = cuerpo.prospecto;

  if (!prospecto?.nombre || !prospecto.scoring) {
    return NextResponse.json(
      { error: "Falta el prospecto o le faltan datos obligatorios." },
      { status: 400 },
    );
  }

  try {
    const resultado = await generarMensajes(prospecto);
    return NextResponse.json(resultado);
  } catch {
    return NextResponse.json(
      { error: "No se pudieron generar los mensajes." },
      { status: 500 },
    );
  }
}
