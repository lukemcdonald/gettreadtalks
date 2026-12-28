import type { ReactNode } from 'react';

import { Suspense } from 'react';

import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui';

import { SidebarsLayout } from './sidebars-layout';

interface AuthPageLayoutProps {
  children: ReactNode;
  description: string;
  title: string;
}

export function AuthPageLayout({
  children,
  description,
  title,
}: AuthPageLayoutProps) {
  return (
    <SidebarsLayout
      content={
        <Card className="m-auto w-full max-w-lg p-8">
          <Suspense>{children}</Suspense>
        </Card>
      }
      leftSidebar={<PageHeader description={description} title={title} />}
    />
  );
}
