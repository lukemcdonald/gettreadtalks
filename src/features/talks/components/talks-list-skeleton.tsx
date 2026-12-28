import { GridList } from '@/components/grid-list';
import { MediaCardSkeleton } from '@/components/skeletons';

export function TalksListSkeleton() {
  return (
    <GridList columns={{ md: 2 }}>
      {Array.from({ length: 6 }).map((_, i) => (
        // oxlint-disable-next-line react/no-array-index-key -- static skeleton items never reorder
        <MediaCardSkeleton key={i} />
      ))}
    </GridList>
  );
}
