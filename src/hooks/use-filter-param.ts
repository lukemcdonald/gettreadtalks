import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useTransition } from 'react';

interface PendingChange {
  /** The URL the change was made on. It no longer applies once the page has another one. */
  from: string;
  query: string;
}

/** The last change until its navigation lands, so a second change builds on it. */
let pendingChange: PendingChange | null = null;

export function useFilterParam(name: string) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const ownChange = useRef<PendingChange | null>(null);

  const current = searchParams.get(name);
  const url = `${pathname}?${searchParams.toString()}`;

  useEffect(() => {
    if (pendingChange?.from !== url) {
      pendingChange = null;
    }
  }, [url]);

  // A navigation can also end without a new URL, when another one replaces it.
  useEffect(() => {
    if (!isPending && ownChange.current) {
      if (pendingChange === ownChange.current) {
        pendingChange = null;
      }

      ownChange.current = null;
    }
  }, [isPending]);

  function update(value: string | null, options?: { scroll?: boolean }) {
    const params = new URLSearchParams(
      pendingChange?.from === url
        ? pendingChange.query
        : searchParams.toString()
    );

    if (value) {
      params.set(name, value);
    } else {
      params.delete(name);
    }

    params.delete('cursor');

    const query = params.toString();
    const change = { from: url, query };

    pendingChange = change;
    ownChange.current = change;
    startTransition(() => {
      router.push(query ? `${pathname}?${query}` : pathname, options);
    });
  }

  function updateUnlessDefault(value: string | null, defaultValue: string) {
    update(value === defaultValue ? null : value);
  }

  return { current, isPending, update, updateUnlessDefault };
}
