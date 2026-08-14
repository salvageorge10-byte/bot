import { NextResponse } from "next/server";
import { iaDisponible } from "@/lib/ai";
import { googlePlacesDisponible } from "@/lib/providers";

/**
 * GET /api/status
 *
 * Le dice a la interfaz qué servicios están configurados, para que el sidebar
 * muestre el estado real. Devuelve booleanos, nunca el valor de las keys.
 */

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    googlePlaces: googlePlacesDisponible(),
    claude: iaDisponible(),
  });
}
