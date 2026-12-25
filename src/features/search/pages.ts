import type { SearchHit } from '@/features/search/types';

import { NAVIGATION_LINKS } from '@/components/site-header/constants';
import { buildCollectionsPath } from '@/features/collections/utils';
import { ACCOUNT_PATH } from '@/lib/entities/paths';

interface SitePage {
  href: string;
  keywords?: string;
  label: string;
}

const PUBLIC_PAGES: SitePage[] = [
  ...NAVIGATION_LINKS.map((link) =>
    link.href === buildCollectionsPath()
      ? { ...link, keywords: 'series' }
      : link
  ),
  { href: '/about', label: 'About' },
  { href: '/beliefs', label: 'Beliefs' },
  { href: '/ai', keywords: 'mcp claude chatgpt cursor', label: 'Use with AI' },
];

const ACCOUNT_PAGES: SitePage[] = [
  { href: '/account/favorites', keywords: 'saved', label: 'Favorites' },
  {
    href: '/account/finished',
    keywords: 'history listened',
    label: 'Finished',
  },
  {
    href: ACCOUNT_PATH,
    keywords: 'account profile email password',
    label: 'Settings',
  },
];

function toWords(text: string) {
  return text.toLowerCase().split(/\s+/u).filter(Boolean);
}

/** Site pages where every query word starts a word in the label or keywords. */
export function getPageHits({
  isSignedIn,
  query,
}: {
  isSignedIn: boolean;
  query: string;
}): SearchHit[] {
  const queryWords = toWords(query);

  if (queryWords.length === 0) {
    return [];
  }

  const pages = isSignedIn ? [...PUBLIC_PAGES, ...ACCOUNT_PAGES] : PUBLIC_PAGES;

  return pages
    .filter((page) => {
      const pageWords = toWords(`${page.label} ${page.keywords ?? ''}`);

      return queryWords.every((queryWord) =>
        pageWords.some((pageWord) => pageWord.startsWith(queryWord))
      );
    })
    .map((page) => ({
      href: page.href,
      id: `page-${page.href}`,
      title: page.label,
      type: 'page',
    }));
}
