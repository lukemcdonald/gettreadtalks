import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

export function useDebouncedSearchParam(paramName: string, delay = 300) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [_isPending, startTransition] = useTransition();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pathnameRef = useRef(pathname);
  const searchParamsRef = useRef(searchParams);
  const routerRef = useRef(router);

  useEffect(() => {
    pathnameRef.current = pathname;
    routerRef.current = router;
    searchParamsRef.current = searchParams;
  });

  const urlValue = searchParams.get(paramName) ?? '';
  const [localValue, setLocalValue] = useState(urlValue);

  const hasPendingEditRef = useRef(false);

  // Sync from URL only when user is not actively editing
  // This handles external URL changes (back navigation, direct URL entry)
  useEffect(() => {
    if (!hasPendingEditRef.current) {
      setLocalValue(urlValue);
    }
  }, [urlValue]);

  useEffect(() => {
    // The URL holds trimmed text, so a space at either end is not an edit.
    if (localValue.trim() === urlValue.trim()) {
      hasPendingEditRef.current = false;
      return;
    }

    hasPendingEditRef.current = true;

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      const params = new URLSearchParams(searchParamsRef.current.toString());

      if (localValue.trim()) {
        params.set(paramName, localValue.trim());
      } else {
        params.delete(paramName);
      }

      params.delete('cursor');

      startTransition(() => {
        const query = params.toString();
        routerRef.current.push(
          query ? `${pathnameRef.current}?${query}` : pathnameRef.current,
          {
            scroll: false,
          }
        );
      });
    }, delay);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [localValue, urlValue, delay, paramName]);

  return [localValue, setLocalValue] as const;
}
