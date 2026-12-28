const IGNORED_PARAMS = new Set(['cursor', 'prevcursor', 'token']);

export function getLocationIntent(
  previous: { path: string; search: string } | null,
  current: { path: string; search: string }
) {
  if (!previous || previous.path !== current.path) {
    return { kind: 'page' as const };
  }

  const { filters, query } = getQueryChange(previous.search, current.search);

  return { filters, kind: 'query' as const, query };
}

export function getQueryChange(previousSearch: string, nextSearch: string) {
  const previous = new URLSearchParams(previousSearch);
  const next = new URLSearchParams(nextSearch);
  const filters: { filter: string; value: string }[] = [];
  let query: string | undefined;

  for (const key of new Set([...next.keys(), ...previous.keys()])) {
    const value = next.get(key) ?? '';

    if (
      IGNORED_PARAMS.has(key.toLowerCase()) ||
      value === (previous.get(key) ?? '')
    ) {
      continue;
    }

    if (key === 'search') {
      query = value;
    } else {
      filters.push({ filter: key, value });
    }
  }

  filters.sort((left, right) => left.filter.localeCompare(right.filter));

  return { filters, query };
}
