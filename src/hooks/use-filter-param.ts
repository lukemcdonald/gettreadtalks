import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useTransition } from 'react';

/** The query of the last navigation until it lands, so a second change builds on the first. */
let pendingQuery: string | null = null;

export function useFilterParam(name: string) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const current = searchParams.get(name);

  useEffect(() => {
    pendingQuery = null;
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the URL is what says the navigation landed
  }, [pathname, searchParams]);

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
