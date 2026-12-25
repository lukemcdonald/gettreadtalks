import { buildClipPath } from '@/features/clips/utils';
import { buildCollectionPath } from '@/features/collections/utils';
import { buildSpeakerPath } from '@/features/speakers/utils';
import { buildTalkPath } from '@/features/talks/utils';

export interface SampleConversation {
  answer: string;
  question: string;
  results: { detail: string; href: string; title: string }[];
}

export const talkSample: SampleConversation = {
  answer: 'Here’s a clip and two talks to go with that joy:',
  question: 'I’m full of joy today. What should I listen to?',
  results: [
    {
      detail: 'by John Piper',
      href: buildClipPath({
        slug: 'your-invincible-joy-is-as-close-as-the-risen-christ',
      }),
      title: 'Your Invincible Joy is as Close as the Risen Christ',
    },
    {
      detail: 'by John Piper',
      href: buildTalkPath({
        slug: 'boasting-only-in-the-cross',
        speaker: { slug: 'john-piper' },
      }),
      title: 'Boasting Only in the Cross',
    },
    {
      detail: 'by Martin Loyd-Jones',
      href: buildTalkPath({
        slug: 'the-gift-of-god',
        speaker: { slug: 'martin-loyd-jones' },
      }),
      title: 'The Gift of God',
    },
  ],
};

export const speakerSample: SampleConversation = {
  answer: 'Three speakers, each with a talk to start with:',
  question: 'Who teaches on prayer?',
  results: [
    {
      detail: 'on The Privilege of Prayer',
      href: buildSpeakerPath({ slug: 'rt-kendall' }),
      title: 'RT Kendall',
    },
    {
      detail: 'on Pray and Be Alone With God',
      href: buildSpeakerPath({ slug: 'paul-washer' }),
      title: 'Paul Washer',
    },
    {
      detail: 'on Pray Like This: ‘Hallowed Be Your Name’',
      href: buildSpeakerPath({ slug: 'john-piper' }),
      title: 'John Piper',
    },
  ],
};

export const seriesSample: SampleConversation = {
  answer: 'Three good ones to work through:',
  question: 'Which series could I start this week?',
  results: [
    {
      detail: 'with five speakers',
      href: buildCollectionPath({ slug: 'five-solas-sermon-series' }),
      title: 'Five Solas Sermon Series',
    },
    {
      detail: 'in four talks',
      href: buildCollectionPath({
        slug: 'love-story-gods-epic-tale-of-redemption',
      }),
      title: 'Love Story: God’s Epic Tale of Redemption',
    },
    {
      detail: 'in six talks',
      href: buildCollectionPath({ slug: 'meaning-for-men' }),
      title: 'Meaning for Men',
    },
  ],
};
