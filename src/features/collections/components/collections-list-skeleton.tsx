import { GridList } from '@/components/grid-list';
import { Card, Skeleton } from '@/components/ui';

export function CollectionsListSkeleton() {
  return (
    <GridList columns={{ sm: 2 }}>
      {Array.from({ length: 6 }).map((_, i) => (
        // oxlint-disable-next-line react/no-array-index-key -- static skeleton items never reorder
        <Card className="flex flex-col gap-3 border-0 p-4" key={i}>
          <Skeleton className="h-5 w-48" />
        </Card>
      ))}
    </GridList>
  );
}
