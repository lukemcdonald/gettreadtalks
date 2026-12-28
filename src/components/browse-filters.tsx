import type { ReactNode } from 'react';

import { MobileFilterDrawer, SearchInput } from '@/components/ui';

import { SidebarContent } from './sidebar-content';

interface BrowseFiltersProps {
  children: ReactNode;
  searchPlaceholder?: string;
}

function MobileBrowseFilters({
  children,
  searchPlaceholder,
}: BrowseFiltersProps) {
  if (!searchPlaceholder) {
    return (
      <div className="md:hidden">
        <MobileFilterDrawer>{children}</MobileFilterDrawer>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 md:hidden">
      <SearchInput className="flex-1" placeholder={searchPlaceholder} />
      <MobileFilterDrawer variant="icon">{children}</MobileFilterDrawer>
    </div>
  );
}

function DesktopBrowseFilters({
  children,
  searchPlaceholder,
}: BrowseFiltersProps) {
  return (
    <div className="hidden md:flex md:flex-col md:gap-5">
      {searchPlaceholder ? (
        <SearchInput label="Search" placeholder={searchPlaceholder} />
      ) : null}
      {children}
    </div>
  );
}

/**
 * Responsive browse-page filters: inline search + icon drawer on mobile, full
 * sidebar on desktop. Omit `searchPlaceholder` for filter-only pages.
 */
export function BrowseFilters(props: BrowseFiltersProps) {
  return (
    <SidebarContent>
      <MobileBrowseFilters {...props} />
      <DesktopBrowseFilters {...props} />
    </SidebarContent>
  );
}
