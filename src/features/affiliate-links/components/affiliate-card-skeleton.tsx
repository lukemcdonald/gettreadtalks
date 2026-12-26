import { Skeleton } from '@/components/ui';

export function AffiliateCardSkeleton() {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:gap-4">
      <Skeleton className="size-32 shrink-0 sm:size-20" />
      <div className="w-full space-y-1">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-40" />
      </div>
    </div>
  );
}
