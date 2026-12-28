import { Card, Skeleton } from '@/components/ui';

export function MediaCardSkeleton() {
  return (
    <Card className="flex-row gap-4 border-0 p-4">
      <Skeleton className="size-12 shrink-0 rounded-md" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-1/3" />
      </div>
    </Card>
  );
}
