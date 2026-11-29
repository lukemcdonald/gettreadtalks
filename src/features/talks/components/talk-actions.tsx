import type { Speaker } from '@/features/speakers/types';
import type { Talk } from '@/features/talks/types';

import { ShareTalkButton } from '@/features/talks/components/share-talk-button';
import { FavoriteTalkButton } from '@/features/users/components/favorite-talk-button';
import { FinishTalkButton } from '@/features/users/components/finish-talk-button';

interface TalkActionsProps {
  speaker: Pick<Speaker, '_id' | 'slug'> | null;
  talk: Pick<Talk, '_id' | 'slug' | 'title'>;
}

export function TalkActions({ speaker, talk }: TalkActionsProps) {
  return (
    <>
      <div>
        <ShareTalkButton speaker={speaker} talk={talk} />
      </div>
      <div>
        <FavoriteTalkButton speaker={speaker} talk={talk} />
        <FinishTalkButton speaker={speaker} talk={talk} />
      </div>
    </>
  );
}
