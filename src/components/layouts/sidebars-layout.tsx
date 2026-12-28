import type { ReactNode } from 'react';

import { Container, Section } from '@/components/ui';

interface SidebarsLayoutProps {
  content: ReactNode;
  leftSidebar: ReactNode;
}

export function SidebarsLayout({ content, leftSidebar }: SidebarsLayoutProps) {
  return (
    <Section spacing="xl">
      <Container>
        <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-12">
          <div className="space-y-6 md:col-span-3">{leftSidebar}</div>

          <div className="min-w-0 space-y-6 md:col-span-9 lg:col-span-6">
            {content}
          </div>
        </div>
      </Container>
    </Section>
  );
}
