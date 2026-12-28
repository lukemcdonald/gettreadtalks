import type { Speaker } from '@/features/speakers/types';

import { expectTracked, expectTrackedTimes, render, screen } from '@/test';

import { ShareSpeakerButton } from './share-speaker-button';

describe('ShareSpeakerButton', () => {
  const MOCK_SPEAKER: Pick<Speaker, '_id' | 'firstName' | 'lastName' | 'slug'> =
    {
      _id: 'speakers:john-doe' as Speaker['_id'],
      firstName: 'John',
      lastName: 'Doe',
      slug: 'john-doe',
    };

  it('tracks speaker_shared with the share method and speaker props', async () => {
    const { click } = render(<ShareSpeakerButton speaker={MOCK_SPEAKER} />);

    await click(screen.getByRole('button'));

    expectTrackedTimes(1);
    expectTracked('speaker_shared', {
      method: 'clipboard',
      speaker_id: MOCK_SPEAKER._id,
      speaker_slug: MOCK_SPEAKER.slug,
    });
  });
});
