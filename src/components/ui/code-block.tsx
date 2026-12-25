'use client';

import { useCopy } from '@/hooks/use-copy';

import { Button } from './primitives/button';

interface CodeBlockProps {
  code: string;
  copyLabel?: string;
}

export function CodeBlock({ code, copyLabel = 'Copy code' }: CodeBlockProps) {
  const { copied, copy } = useCopy();
  const label = copied ? 'Copied' : copyLabel;

  return (
    <div className="relative">
      <pre className="bg-muted rounded-lg p-3 pr-20 text-xs wrap-anywhere whitespace-pre-wrap sm:text-sm">
        <code>{code}</code>
      </pre>
      <Button
        aria-label={label}
        className="absolute top-2 right-2"
        onClick={() => copy(code)}
        size="xs"
        type="button"
        variant="outline"
      >
        {copied ? 'Copied' : 'Copy'}
      </Button>
    </div>
  );
}
