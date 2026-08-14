/**
 * Links de contacto a partir del teléfono.
 *
 * El link de WhatsApp se arma solo cuando tenemos el número en formato
 * internacional. Adivinar el código de país a partir de un número nacional
 * generaría links rotos, y un link roto es peor que no ofrecer el botón.
 */

export function enlaceTelefono(telefono: string | null): string | null {
  if (!telefono) return null;
  const digitos = telefono.replace(/[^\d+]/g, "");
  return digitos.length >= 6 ? `tel:${digitos}` : null;
}

export function enlaceWhatsapp(
  telefonoInternacional: string | null | undefined,
): string | null {
  if (!telefonoInternacional) return null;
  if (!telefonoInternacional.trim().startsWith("+")) return null;

  const digitos = telefonoInternacional.replace(/\D/g, "");
  if (digitos.length < 8) return null;

  return `https://wa.me/${digitos}`;
}
