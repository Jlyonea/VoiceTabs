/** Paths used by fixed pages; artist slugs cannot use them because artists live at /:artistSlug. */
export const RESERVED_SLUGS = new Set(['admin', 'entrar', 'cadastro', 'minha-conta', 'afinador', 'busca', 'assets']);

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** "Canção Nº 1!" -> "cancao-n-1". */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Returns an error message, or null when the slug is valid. */
export function validateSlug(slug: string, kind: 'artist' | 'song'): string | null {
  if (!SLUG_PATTERN.test(slug)) {
    return 'Use só letras minúsculas sem acento, números e hífens (ex.: minha-musica).';
  }
  if (kind === 'artist' && RESERVED_SLUGS.has(slug)) {
    return `"${slug}" é reservado pelo site; escolha outro.`;
  }
  return null;
}
