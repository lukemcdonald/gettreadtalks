import { Skeleton } from '@/components/ui';

export function AffiliateCardSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="size-32" />
      <Skeleton className="h-6 w-32" />
      <Skeleton className="h-8 w-full" />
    </div>
  );
}
