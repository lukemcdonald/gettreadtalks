import { cacheLife } from 'next/cache';

import { site } from '@/configs/site';

// oxlint-disable-next-line require-await -- `use cache` requires an async function
async function loadCopyrightYear() {
  'use cache';
  cacheLife('hours');

  return new Date().getFullYear();
}

export async function Copyright() {
  const year = await loadCopyrightYear();

  return (
    <span>
      &copy; {site.name} {year}
    </span>
  );
}
