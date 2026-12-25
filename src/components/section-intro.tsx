import type { ReactNode } from 'react';

interface SectionIntroProps {
  description?: ReactNode;
  title?: string;
}

/** Small label and short text that sit beside a section's content. */
export function SectionIntro({ description, title }: SectionIntroProps) {
  return (
    <div className="text-muted-foreground space-y-3">
      <h2 className="text-xs font-semibold tracking-wide uppercase">{title}</h2>
      {!!description && (
        <div className="text-sm leading-relaxed text-pretty sm:text-base">
          {description}
        </div>
      )}
    </div>
  );
}
