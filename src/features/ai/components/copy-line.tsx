'use client';

import type { ReactNode } from 'react';

import { CheckIcon, CopyIcon } from 'lucide-react';

import { useCopy } from '@/hooks/use-copy';

interface CopyLineProps {
  children: ReactNode;
  testId?: string;
  text: string;
}

/** A full-width line of text that copies on click. */
export function CopyLine({ children, testId, text }: CopyLineProps) {
  const { copied, copy } = useCopy();
  const Icon = copied ? CheckIcon : CopyIcon;

  return (
    <>
      <button
        className="group focus-visible:ring-ring flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm py-3 text-left outline-none focus-visible:ring-2"
        data-testid={testId}
        onClick={() => copy(text)}
        type="button"
      >
        <span className="min-w-0 text-pretty wrap-anywhere select-text">
          <span className="sr-only">Copy </span>
          {children}
        </span>
        <Icon
          aria-hidden="true"
          className="text-muted-foreground group-hover:text-foreground size-4 shrink-0 transition-colors"
        />
      </button>
      <output className="sr-only">{copied ? 'Copied' : ''}</output>
    </>
  );
}
