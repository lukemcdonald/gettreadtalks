'use client';

import { useHeaderSearch } from '@/features/search/hooks/use-header-search';
import { useMediaQuery } from '@/hooks/use-media-query';

import { DesktopSearchDialog } from './desktop-search-dialog';
import {
  HeaderSearchDesktopTrigger,
  HeaderSearchMobileTrigger,
  SearchHotkeyLabel,
} from './header-search-triggers';
import { MobileSearchDrawer } from './mobile-search-drawer';

export function HeaderSearchFallback() {
  return (
    <>
      <span className="md:hidden">
        <HeaderSearchMobileTrigger
          aria-hidden
          className="pointer-events-none"
          disabled
        />
      </span>
      <span className="hidden md:inline-flex">
        <HeaderSearchDesktopTrigger
          aria-hidden
          className="pointer-events-none m-1.5"
          disabled
          hotkey={<SearchHotkeyLabel />}
        />
      </span>
    </>
  );
}

export function HeaderSearch() {
  // Tailwind's md, which shows the triggers; the hook's own md is 800 px.
  const isMobile = useMediaQuery({ max: 768 });
  const search = useHeaderSearch();
  const SearchOverlay = isMobile ? MobileSearchDrawer : DesktopSearchDialog;

  function openSearch() {
    search.handleOpenChange(true);
  }

  return (
    <>
      <span className="md:hidden">
        <HeaderSearchMobileTrigger onClick={openSearch} />
      </span>
      <span className="hidden md:inline-flex">
        <HeaderSearchDesktopTrigger
          className="m-1.5"
          hotkey={<SearchHotkeyLabel />}
          onClick={openSearch}
        />
      </span>
      <SearchOverlay
        groups={search.groups}
        isLoading={search.isLoading}
        onOpenChange={search.handleOpenChange}
        onSelect={search.handleSelect}
        onValueChange={search.handleValueChange}
        open={search.open}
        value={search.value}
      />
    </>
  );
}
