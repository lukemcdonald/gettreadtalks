'use client';

import type { Route } from 'next';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

function isPlainLeftClick(event: MouseEvent) {
  return (
    event.button === 0 &&
    !(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
  );
}

function getGuardedHref(event: MouseEvent) {
  if (!(isPlainLeftClick(event) && event.target instanceof Element)) {
    return null;
  }

  const anchor = event.target.closest('a[href]');

  if (
    !(anchor instanceof HTMLAnchorElement) ||
    (anchor.target && anchor.target !== '_self') ||
    anchor.hasAttribute('download')
  ) {
    return null;
  }

  const url = new URL(anchor.href, window.location.href);
  const { location } = window;

  if (
    url.origin !== location.origin ||
    (url.pathname === location.pathname && url.search === location.search)
  ) {
    return null;
  }

  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * While dirty, asks before same-origin link navigation and warns on refresh or
 * tab close. The browser Back button is not guarded.
 */
export function useUnsavedChangesGuard(isDirty: boolean) {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    if (!isDirty) {
      return;
    }

    function handleClick(event: MouseEvent) {
      const href = getGuardedHref(event);

      if (!href) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      setPendingHref(href);
    }

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }

    document.addEventListener('click', handleClick, true);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('click', handleClick, true);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isDirty]);

  return {
    onLeave: () => {
      if (pendingHref) {
        router.push(pendingHref as Route);
      }

      setPendingHref(null);
    },
    onOpenChange: (open: boolean) => {
      if (!open) {
        setPendingHref(null);
      }
    },
    open: pendingHref !== null,
  };
}
