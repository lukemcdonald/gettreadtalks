import type { ComponentProps, ReactNode } from 'react';

import { Container, Section } from '@/components/ui';
import { cn } from '@/utils';

interface CenteredLayoutProps {
  content: ReactNode;
  header?: ReactNode;
  maxWidth?: keyof typeof maxWidthClasses;
  render?: ComponentProps<typeof Section>['render'];
}

const maxWidthClasses = {
  prose: 'max-w-prose',
  wide: 'max-w-4xl',
};

export function CenteredLayout({
  content,
  header,
  maxWidth = 'prose',
  render,
}: CenteredLayoutProps) {
  return (
    <Section render={render} spacing="xl">
      <Container className={cn('mx-auto', maxWidthClasses[maxWidth])}>
        {!!header && <div className="mb-10">{header}</div>}
        <div className="space-y-6">{content}</div>
      </Container>
    </Section>
  );
}
