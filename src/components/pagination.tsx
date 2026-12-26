'use client';

import { useRouter, useSearchParams } from 'next/navigation';

import { Button } from '@/components/ui';

interface PaginationProps {
  continueCursor: string | null;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  itemCount: number;
}

/** Keeps one `prevCursor` per earlier page after the first, oldest first. */
function setCursors(
  params: URLSearchParams,
  { cursor, earlierCursors }: { cursor?: string; earlierCursors: string[] }
) {
  params.delete('cursor');
  params.delete('prevCursor');

  for (const earlierCursor of earlierCursors) {
    params.append('prevCursor', earlierCursor);
  }

  if (cursor) {
    params.set('cursor', cursor);
  }
}

export function Pagination({
  continueCursor,
  hasNextPage,
  hasPrevPage,
}: PaginationProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  if (!(hasNextPage || hasPrevPage)) {
    return null;
  }

  function handlePrevious() {
    const params = new URLSearchParams(searchParams.toString());
    const earlierCursors = params.getAll('prevCursor');
    const previousCursor = earlierCursors.pop();

    setCursors(params, { cursor: previousCursor, earlierCursors });

    const queryString = params.toString();
    router.push(queryString ? `?${queryString}` : window.location.pathname);
  }

  function handleNext() {
    if (!continueCursor) {
      return;
    }

    const params = new URLSearchParams(searchParams.toString());
    const currentCursor = params.get('cursor');

    setCursors(params, {
      cursor: continueCursor,
      earlierCursors: currentCursor
        ? [...params.getAll('prevCursor'), currentCursor]
        : [],
    });
    router.push(`?${params.toString()}`);
  }

  return (
    <div className="flex justify-center gap-4">
      <Button
        disabled={!hasPrevPage}
        onClick={handlePrevious}
        variant="outline"
      >
        Previous
      </Button>
      <Button disabled={!hasNextPage} onClick={handleNext} variant="outline">
        Next
      </Button>
    </div>
  );
}
