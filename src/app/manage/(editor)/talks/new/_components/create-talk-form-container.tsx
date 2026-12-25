'use client';

import type { ComponentProps } from 'react';

import { useAction } from 'convex/react';

import { api } from '@/convex/_generated/api';
import { CreateTalkForm } from '@/features/talks/components/create-talk-form';

export function CreateTalkFormContainer(
  delegated: Omit<ComponentProps<typeof CreateTalkForm>, 'fetchRepeatTalk'>
) {
  const fetchRepeatTalk = useAction(api.talks.fetchRepeatTalk);

  return <CreateTalkForm {...delegated} fetchRepeatTalk={fetchRepeatTalk} />;
}
