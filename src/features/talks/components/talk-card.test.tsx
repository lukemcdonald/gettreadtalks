import type { Speaker } from '@/features/speakers/types';
import type { Talk } from '@/features/talks/types';

import { render, screen } from '@/test';

import { TalkCard } from './talk-card';

describe('TalkCard', () => {
  const speaker = {
    firstName: 'Jeff',
    lastName: 'Durbin',
    slug: 'jeff-durbin',
  } satisfies Pick<Speaker, 'firstName' | 'lastName' | 'slug'>;
  const talk = {
    slug: 'confronting-the-woke-church',
    title: 'Confronting the Woke Church',
  } satisfies Pick<Talk, 'slug' | 'title'>;

  it('shows the speaker and the scripture when both exist', () => {
    render(
      <TalkCard
        speaker={speaker}
        talk={{ ...talk, scripture: 'Acts 19:23-31' }}
      />
    );

    expect(screen.getByText('Jeff Durbin')).toBeVisible();
    expect(screen.getByText('Acts 19:23-31')).toBeVisible();
  });

  it('shows a format label when the talk has one', () => {
    render(<TalkCard speaker={speaker} talk={{ ...talk, format: 'debate' }} />);

    expect(screen.getByText('Debate')).toBeVisible();
  });

  it('renders the title at the given heading level', () => {
    render(<TalkCard headingLevel={3} speaker={speaker} talk={talk} />);

    expect(screen.getByRole('heading', { level: 3 })).toBeVisible();
  });
});
