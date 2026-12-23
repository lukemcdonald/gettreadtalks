'use client';

import { MobileNavView } from '@/components/site-header/navigation/mobile-nav-view';
import { useCurrentUser } from '@/features/users/hooks/use-current-user';

export function MobileNav({ className }: { className?: string }) {
  const { data: user, isLoading } = useCurrentUser();

  return (
    <MobileNavView className={className} isLoading={isLoading} user={user} />
  );
}
