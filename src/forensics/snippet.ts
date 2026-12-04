const MAX = 200;

/** Whitespace-collapsed outerHTML of an element, max 200 chars. Never throws. */
export function snippet(el: Element | null | undefined): string {
  if (!el) return '';
  try {
    return snippetText(el.outerHTML);
  } catch {
    return '';
  }
}

export function snippetText(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > MAX ? flat.slice(0, MAX - 1) + '\u2026' : flat;
}
