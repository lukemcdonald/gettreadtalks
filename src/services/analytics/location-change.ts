import { page } from './client';
import { getLocationIntent } from './query-change';
import { track } from './track';

interface Location {
  path: string;
  search: string;
}

export function trackLocationChange(
  previous: Location | null,
  current: Location
) {
  const intent = getLocationIntent(previous, current);

  if (intent.kind === 'page') {
    void page();
    return;
  }

  const { path } = current;
  const { filters, query } = intent;

  if (query !== undefined && path !== '/search') {
    void track('search_performed', { path, query, source: 'page' });
  }

  for (const { filter, value } of filters) {
    void track('filter_applied', { filter, path, value });
  }
}
