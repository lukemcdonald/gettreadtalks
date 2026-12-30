import { GridList } from '@/components/grid-list';
import { MediaCardSkeleton } from '@/components/skeletons';
import { Skeleton } from '@/components/ui';

export function SpeakersListSkeleton() {
  return (
    <div className="space-y-6 md:space-y-12">
      {Array.from({ length: 3 }).map((_, groupIndex) => (
        // oxlint-disable-next-line react/no-array-index-key -- static skeleton groups never reorder
        <section className="space-y-3 md:space-y-6" key={groupIndex}>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-8" />
            <Skeleton className="h-4 w-24" />
          </div>
          <GridList columns={{ lg: 3, sm: 2 }}>
            {Array.from({ length: 6 }).map((_item, itemIndex) => (
              // oxlint-disable-next-line react/no-array-index-key -- static skeleton items never reorder
              <MediaCardSkeleton key={itemIndex} />
            ))}
          </GridList>
        </section>
      ))}
    </div>
  );
}
