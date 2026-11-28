/**
 * Normaliza o nome para comparação de duplicidade:
 * sem acentos, minúsculo, sem pontuação e com espaços únicos.
 */
export function normalizePersonName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
