/** esv.org passage URL, e.g. `1 Corinthians 15` -> `https://www.esv.org/1+Corinthians+15/`. */
export function buildEsvPassageUrl(reference: string) {
  return `https://www.esv.org/${encodeURI(reference.trim().replaceAll(/\s+/gu, '+'))}/`;
}
