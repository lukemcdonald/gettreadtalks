/** esv.org passage URL, e.g. `1 Corinthians 15` -> `https://www.esv.org/1+Corinthians+15/`. */
export function buildEsvPassageUrl(reference: string) {
  const path = reference
    .trim()
    .split(/\s+/u)
    .map((word) => encodeURIComponent(word).replaceAll('%3A', ':'))
    .join('+');

  return `https://www.esv.org/${path}/`;
}
