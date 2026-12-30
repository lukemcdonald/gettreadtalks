import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useTransition } from 'react';

/** The last pushed query until its page loads, so a second change builds on it. */
let pendingQuery: string | null = null;

export function useFilterParam(name: string) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const current = searchParams.get(name);

  useEffect(() => {
    pendingQuery = null;
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- new params mean the push has landed
  }, [searchParams]);

  function update(value: string | null, options?: { scroll?: boolean }) {
    const params = new URLSearchParams(pendingQuery ?? searchParams.toString());

    if (value) {
      params.set(name, value);
    } else {
      params.delete(name);
    }

    params.delete('cursor');

    const query = params.toString();

    pendingQuery = query;
    startTransition(() => {
      router.push(query ? `${pathname}?${query}` : pathname, options);
    });
  }

  function updateUnlessDefault(value: string | null, defaultValue: string) {
    update(value === defaultValue ? null : value);
  }

  return { current, isPending, update, updateUnlessDefault };
}
