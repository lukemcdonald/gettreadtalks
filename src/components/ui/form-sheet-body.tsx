import type { ReactNode } from 'react';

import { BottomDrawerPanel } from '@/components/ui/bottom-drawer';
import { DrawerFooter } from '@/components/ui/primitives/drawer';

interface FormSheetBodyProps {
  children: ReactNode;
  footer: ReactNode;
}

export function FormSheetBody({ children, footer }: FormSheetBodyProps) {
  return (
    <>
      <BottomDrawerPanel>{children}</BottomDrawerPanel>

      <DrawerFooter className="shrink-0">{footer}</DrawerFooter>
    </>
  );
}
