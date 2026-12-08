import type { ReactNode } from 'react';

import { AreaLayout } from '@/components/layouts';

export default function ManageAreaLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <AreaLayout>{children}</AreaLayout>;
}
