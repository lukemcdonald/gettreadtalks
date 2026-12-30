import { SidebarContent } from '@/components/sidebar-content';
import { Skeleton } from '@/components/ui';

function DesktopFilterFieldSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-4 w-14" />
      <Skeleton className="h-9.5 w-full" />
    </div>
  );
}

interface SidebarFiltersSkeletonProps {
  /** Fields in the desktop sidebar, counting search. */
  fieldCount: number;
  hasSearch?: boolean;
}

/** Matches `BrowseFilters` with the same number of fields. */
export function SidebarFiltersSkeleton({
  fieldCount,
  hasSearch = false,
}: SidebarFiltersSkeletonProps) {
  return (
    <SidebarContent>
      <div className="flex items-center gap-2 md:hidden">
        <Skeleton
          className={hasSearch ? 'h-9.5 flex-1' : 'h-9 flex-1 sm:h-8'}
        />
        {hasSearch ? <Skeleton className="size-10 shrink-0" /> : null}
      </div>
      <div className="hidden md:flex md:flex-col md:gap-5">
        {Array.from({ length: fieldCount }).map((_, i) => (
          // oxlint-disable-next-line react/no-array-index-key -- static skeleton fields never reorder
          <DesktopFilterFieldSkeleton key={i} />
        ))}
      </div>
    </SidebarContent>
  );
}
