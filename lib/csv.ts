import { ETIQUETAS_ESTADO } from "./etiquetas";
import { etiquetaRubro } from "./rubros";
import { urlInstagram } from "./social";
import type { EstadoGuardado, Prospecto } from "./types";

/**
 * Exportación a CSV con las columnas pedidas en el brief.
 *
 * Dos detalles que importan para que el archivo abra bien en Excel argentino:
 * el BOM UTF-8 (si no, las tildes salen rotas) y el escapado de comillas.
 */

const COLUMNAS = [
  "Nombre",
  "Rubro",
  "Zona",
  "Instagram",
  "Web",
  "Teléfono",
  "Score",
  "Estado",
  "Mensaje",
] as const;

function escapar(valor: string | null | undefined): string {
  if (valor == null || valor === "") return "";

  const texto = String(valor).replace(/\r?\n/g, " ").trim();
  // Un campo con coma, comilla o punto y coma tiene que ir entre comillas.
  if (/[",;]/.test(texto)) {
    return `"${texto.replace(/"/g, '""')}"`;
  }
  return texto;
}

export function generarCsv(
  prospectos: Prospecto[],
  estados: Record<string, EstadoGuardado>,
): string {
  const filas: string[] = [COLUMNAS.join(",")];

  for (const prospecto of prospectos) {
    const guardado = estados[prospecto.id];

    filas.push(
      [
        escapar(prospecto.nombre),
        escapar(etiquetaRubro(prospecto.rubro)),
        escapar(prospecto.zona ?? "No encontrado"),
        escapar(
          prospecto.instagram ? urlInstagram(prospecto.instagram) : "No encontrado",
        ),
        escapar(prospecto.sitioWeb ?? "No encontrado"),
        escapar(prospecto.telefono ?? "No encontrado"),
        String(prospecto.scoring.puntaje),
        escapar(ETIQUETAS_ESTADO[guardado?.estado ?? "sin-contactar"]),
        escapar(guardado?.mensajeGuardado ?? ""),
      ].join(","),
    );
  }

  return filas.join("\r\n");
}

export function descargarCsv(contenido: string, nombreArchivo: string): void {
  // El BOM hace que Excel reconozca UTF-8 y no rompa las tildes.
  const BOM = String.fromCharCode(0xfeff);
  const blob = new Blob([BOM + contenido], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);
}

export function nombreArchivoCsv(rubro: string, ubicacion: string): string {
  const limpiar = (texto: string) =>
    texto
      .toLowerCase()
      .normalize("NFD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24);

  const fecha = new Date().toISOString().slice(0, 10);
  const partes = ["zek-prospectos", limpiar(rubro), limpiar(ubicacion), fecha]
    .filter(Boolean)
    .join("-");

  return `${partes}.csv`;
}
