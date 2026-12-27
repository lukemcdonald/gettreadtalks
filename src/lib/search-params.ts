/** Reads a comma-separated slug param such as `?speakers=a,b`. */
export function parseSlugList(value?: string) {
  return value ? value.split(',').filter(Boolean) : undefined;
}
