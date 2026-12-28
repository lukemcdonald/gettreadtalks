import type { ComponentProps, ReactNode } from 'react';

import { Container, Section } from '@/components/ui';
import { cn } from '@/utils';

interface SidebarLayoutProps {
  content: ReactNode;
  header?: ReactNode;
  render?: ComponentProps<typeof Section>['render'];
  sidebar: ReactNode;
  sidebarSticky?: boolean;
}

export function SidebarLayout({
  content,
  header,
  render,
  sidebar,
  sidebarSticky = false,
}: SidebarLayoutProps) {
  return (
    <Section render={render} spacing="xl">
      <Container>
        {!!header && <div className="mb-10">{header}</div>}

        <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-12">
          <div
            className={cn(
              'space-y-6 md:col-span-3',
              sidebarSticky && 'md:sticky md:top-20 md:h-fit'
            )}
          >
            {sidebar}
          </div>

          <div className="min-w-0 space-y-6 md:col-span-9">{content}</div>
        </div>
      </Container>
    </Section>
  );
}
