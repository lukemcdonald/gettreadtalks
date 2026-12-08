import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { Skeleton } from '@/components/ui';
import { PRIVATE_ROBOTS } from '@/lib/metadata';
import { AdminGate } from '@/services/auth/admin-gate';

export const metadata: Metadata = {
  robots: PRIVATE_ROBOTS,
};

export default function ManageLayout({ children }: { children: ReactNode }) {
  return (
    <AdminGate
      fallback={<Skeleton className="h-96 w-full" />}
      redirect="/login?redirect=/manage"
    >
      {children}
    </AdminGate>
  );
}
