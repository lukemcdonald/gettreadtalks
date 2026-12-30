import { useEffect, useRef, useState } from 'react';

import { useFilterParam } from './use-filter-param';

export function useDebouncedSearchParam(paramName: string, delay = 300) {
  const { current, update } = useFilterParam(paramName);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateRef = useRef(update);

  useEffect(() => {
    updateRef.current = update;
  });

  const urlValue = current ?? '';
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
      updateRef.current(localValue.trim() || null, { scroll: false });
    }, delay);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [localValue, urlValue, delay]);

  return [localValue, setLocalValue] as const;
}
