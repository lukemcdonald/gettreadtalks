import type { ReactNode } from 'react';

import { Card } from '@/components/ui';
import { FauxLink } from '@/components/ui/link';

import { MediaCardSubtitle } from './media-card-subtitle';
import { MediaCardTitle } from './media-card-title';

interface MediaCardProps {
  ariaLabel?: string;
  'data-testid'?: string;
  headingLevel?: 2 | 3;
  href: string;
  media?: ReactNode;
  subtitle?: ReactNode;
  title: ReactNode;
}

export function MediaCard({
  ariaLabel,
  'data-testid': testId,
  headingLevel,
  href,
  media,
  subtitle,
  title,
}: MediaCardProps) {
  return (
    <Card className="group card-interactive relative flex-row items-center gap-3.5 border-0 p-4 [contain-intrinsic-size:auto_80px] [content-visibility:auto]">
      {media}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
        <MediaCardTitle level={headingLevel}>
          <FauxLink aria-label={ariaLabel} data-testid={testId} href={href}>
            {title}
          </FauxLink>
        </MediaCardTitle>
        {!!subtitle && <MediaCardSubtitle>{subtitle}</MediaCardSubtitle>}
      </div>
    </Card>
  );
}
