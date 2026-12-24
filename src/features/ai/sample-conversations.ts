import { buildClipPath } from '@/features/clips/utils';
import { buildTalkPath } from '@/features/talks/utils';

export interface SampleConversation {
  answer: string;
  isOrdered?: boolean;
  note?: string;
  question: string;
  results: { href: string; speaker: string; title: string }[];
}

const buildSampleTalk = (
  speaker: string,
  speakerSlug: string,
  title: string,
  slug: string
) => ({
  href: buildTalkPath({ slug, speaker: { slug: speakerSlug } }),
  speaker,
  title,
});

const boastingOnlyInTheCross = buildSampleTalk(
  'John Piper',
  'john-piper',
  'Boasting Only in the Cross',
  'boasting-only-in-the-cross'
);

/** Sample answers shaped like real AI replies: text with links, not cards. */
export const findSample: SampleConversation = {
  answer: 'Here’s a clip and two talks to go with that joy:',
  question: 'I’m full of joy today. What should I listen to?',
  results: [
    {
      href: buildClipPath({
        slug: 'your-invincible-joy-is-as-close-as-the-risen-christ',
      }),
      speaker: 'John Piper',
      title: 'Your Invincible Joy is as Close as the Risen Christ',
    },
    boastingOnlyInTheCross,
    buildSampleTalk(
      'Martin Loyd-Jones',
      'martin-loyd-jones',
      'The Gift of God',
      'the-gift-of-god'
    ),
  ],
};

export const planSample: SampleConversation = {
  answer: 'One talk a day:',
  isOrdered: true,
  question: 'Plan five days of listening on marriage.',
  results: [
    buildSampleTalk(
      'Voddie Baucham',
      'voddie-baucham',
      'Love and Marriage: In the Beginning',
      'love-and-marriage-in-the-beginning'
    ),
    buildSampleTalk(
      'Voddie Baucham',
      'voddie-baucham',
      'Love and Marriage: The Better Half',
      'love-and-marriage-the-better-half'
    ),
    buildSampleTalk(
      'Voddie Baucham',
      'voddie-baucham',
      'Love and Marriage: The Other Half',
      'love-and-marriage-the-other-half'
    ),
    buildSampleTalk(
      'Voddie Baucham',
      'voddie-baucham',
      'Love and Marriage: True Love',
      'love-and-marriage-true-love'
    ),
    buildSampleTalk(
      'Jay Adams',
      'jay-adams',
      'Jesus Cares About Your Marriage',
      'jesus-cares-about-your-marriage'
    ),
  ],
};

export const seriesSample: SampleConversation = {
  answer: 'Five talks, five speakers. Start at the top:',
  isOrdered: true,
  question: 'Walk me through the Five Solas series.',
  results: [
    buildSampleTalk(
      'Michael Mahoney',
      'michael-mahoney',
      'The Glory of God (Soli Deo Gloria)',
      'the-glory-of-god-soli-deo-gloria'
    ),
    buildSampleTalk(
      'Austin Duncan',
      'austin-duncan',
      'The Word of God (Sola Scriptura)',
      'the-word-of-god-sola-scriptura'
    ),
    buildSampleTalk(
      'Paul Twiss',
      'paul-twiss',
      'The Grace of God (Sola Gratia)',
      'the-grace-of-god-sola-gratia'
    ),
    buildSampleTalk(
      'Mike Riccardi',
      'mike-riccardi',
      'The Gospel of God (Sola Fide)',
      'the-gospel-of-god-sola-fide'
    ),
    buildSampleTalk(
      'Nathan Busenitz',
      'nathan-busenitz',
      'The Work of God (Solus Christus)',
      'the-work-of-god-solus-christus'
    ),
  ],
};

export const trackSample: SampleConversation = {
  answer: 'Done. I marked it finished and added it to your favorites:',
  note: 'You sign in the first time you save something.',
  question: 'I finished that one. Save it to my favorites too.',
  results: [boastingOnlyInTheCross],
};
