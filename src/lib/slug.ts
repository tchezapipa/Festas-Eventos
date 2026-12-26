/**
 * Converte um nome legível num slug seguro para URLs e identificadores de tenant.
 * Remove acentos, baixa para minúsculas e substitui sequências inválidas por hífen.
 */
export function slugify(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
}
