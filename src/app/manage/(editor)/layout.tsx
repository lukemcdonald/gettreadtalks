import type { ReactNode } from 'react';

import { Section } from '@/components/ui';

/** Full-width frame for item editors; no Manage left nav. */
export default function ManageEditorLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Section spacing="lg">
      <div className="mx-auto w-full max-w-7xl">{children}</div>
    </Section>
  );
}
