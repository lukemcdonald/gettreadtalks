import type { AuthUser } from '@/services/auth/types';

import { CircleUser as UserIcon } from 'lucide-react';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui';

interface AccountAvatarProps {
  user: Pick<AuthUser, 'image'>;
}

export function AccountAvatar({ user }: AccountAvatarProps) {
  return (
    <Avatar className="size-6">
      {!!user.image && <AvatarImage alt="" src={user.image} />}
      <AvatarFallback className="bg-transparent">
        <UserIcon className="size-6" />
      </AvatarFallback>
    </Avatar>
  );
}
