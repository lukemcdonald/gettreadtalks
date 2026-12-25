'use client';

import { useEffect, useRef, useState } from 'react';

const COPIED_MS = 2000;

/** Copies text and reports success for two seconds, only once the write worked. */
export function useCopy() {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<number>(undefined);

  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  const copy = async (text: string) => {
    window.clearTimeout(resetTimer.current);

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setCopied(false);
      return;
    }

    setCopied(true);
    window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
  };

  return { copied, copy };
}
