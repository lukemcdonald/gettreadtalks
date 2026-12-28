import type { api } from '@/convex/_generated/api';
import type { FunctionReturnType } from 'convex/server';

export const SEARCH_RESULT_TYPES = [
  'talk',
  'speaker',
  'topic',
  'collection',
  'clip',
  'page',
] as const;

export type SearchResultType = (typeof SEARCH_RESULT_TYPES)[number];

export interface CommandSearchItem {
  href: string;
  label: string;
  scripture?: string;
  subtitle?: string;
  value: string;
}

export interface CommandSearchGroup {
  items: CommandSearchItem[];
  value: string;
}

export interface SearchOverlayProps {
  groups: CommandSearchGroup[];
  isLoading: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (item: CommandSearchItem) => void;
  onValueChange: (value: string) => void;
  open: boolean;
  value: string;
}

export interface SearchHit {
  href: string;
  id: string;
  scripture?: string;
  subtitle?: string;
  title: string;
  type: SearchResultType;
}

export type SiteSearchResult = FunctionReturnType<typeof api.search.searchSite>;
