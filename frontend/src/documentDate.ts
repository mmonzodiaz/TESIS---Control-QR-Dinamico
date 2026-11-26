/** Fecha de emisión de la cédula digital, como en un documento: 29 SEP 2026. */
export function documentDate(unix: number): string {
  return new Date(unix * 1000)
    .toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" })
    .replace(/\./g, "")
    .toUpperCase();
}
