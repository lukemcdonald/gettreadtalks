'use client';

import type { ReactNode } from 'react';

import { SlidersHorizontalIcon } from 'lucide-react';

import {
  BottomDrawer,
  BottomDrawerPanel,
  BottomDrawerPopup,
} from '@/components/ui/bottom-drawer';
import { Badge } from '@/components/ui/primitives/badge';
import { Button } from '@/components/ui/primitives/button';
import {
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/primitives/drawer';
import { useActiveFilterCount } from '@/hooks/use-active-filter-count';

interface MobileFilterDrawerProps {
  children: ReactNode;
  variant?: 'default' | 'icon';
}

function IconFilterTrigger({ count }: { count: number }) {
  return (
    <DrawerTrigger
      render={<Button aria-label="Filters" size="icon-lg" variant="outline" />}
    >
      <SlidersHorizontalIcon />
      {count > 0 && (
        <span className="bg-primary text-primary-foreground absolute -top-1.5 -right-1.5 flex size-[18px] items-center justify-center rounded-full text-[10px] font-semibold">
          {count}
        </span>
      )}
    </DrawerTrigger>
  );
}

function DefaultFilterTrigger({ count }: { count: number }) {
  return (
    <DrawerTrigger
      className="w-full"
      render={<Button size="sm" variant="outline" />}
    >
      <SlidersHorizontalIcon />
      Filters
      {count > 0 && (
        <Badge size="sm" variant="secondary">
          {count}
        </Badge>
      )}
    </DrawerTrigger>
  );
}

export function MobileFilterDrawer({
  children,
  variant = 'default',
}: MobileFilterDrawerProps) {
  const count = useActiveFilterCount();
  const FilterTrigger =
    variant === 'icon' ? IconFilterTrigger : DefaultFilterTrigger;

  return (
    <BottomDrawer>
      <FilterTrigger count={count} />
      <BottomDrawerPopup>
        <DrawerHeader>
          <DrawerTitle>Filters</DrawerTitle>
        </DrawerHeader>
        <BottomDrawerPanel>
          <div className="flex flex-col gap-5 pb-2">{children}</div>
        </BottomDrawerPanel>
      </BottomDrawerPopup>
    </BottomDrawer>
  );
}
