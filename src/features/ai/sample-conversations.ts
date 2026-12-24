import { buildClipPath } from '@/features/clips/utils';
import { buildTalkPath } from '@/features/talks/utils';

export interface SampleConversation {
  answer: string;
  isOrdered?: boolean;
  note?: string;
  question: string;
  results: { href: string; speaker: string; title: string }[];
}

interface SampleTalk {
  slug: string;
  speaker: { name: string; slug: string };
  title: string;
}

const johnPiper = { name: 'John Piper', slug: 'john-piper' };
const voddieBaucham = { name: 'Voddie Baucham', slug: 'voddie-baucham' };

const toResult = ({ slug, speaker, title }: SampleTalk) => ({
  href: buildTalkPath({ slug, speaker }),
  speaker: speaker.name,
  title,
});

const boastingOnlyInTheCross = toResult({
  slug: 'boasting-only-in-the-cross',
  speaker: johnPiper,
  title: 'Boasting Only in the Cross',
});

export const findSample: SampleConversation = {
  answer: 'Here’s a clip and two talks to go with that joy:',
  question: 'I’m full of joy today. What should I listen to?',
  results: [
    {
      href: buildClipPath({
        slug: 'your-invincible-joy-is-as-close-as-the-risen-christ',
      }),
      speaker: johnPiper.name,
      title: 'Your Invincible Joy is as Close as the Risen Christ',
    },
    boastingOnlyInTheCross,
    toResult({
      slug: 'the-gift-of-god',
      speaker: { name: 'Martin Loyd-Jones', slug: 'martin-loyd-jones' },
      title: 'The Gift of God',
    }),
  ],
};

export const planSample: SampleConversation = {
  answer: 'One talk a day:',
  isOrdered: true,
  question: 'Plan five days of listening on marriage.',
  results: [
    toResult({
      slug: 'love-and-marriage-in-the-beginning',
      speaker: voddieBaucham,
      title: 'Love and Marriage: In the Beginning',
    }),
    toResult({
      slug: 'love-and-marriage-the-better-half',
      speaker: voddieBaucham,
      title: 'Love and Marriage: The Better Half',
    }),
    toResult({
      slug: 'love-and-marriage-the-other-half',
      speaker: voddieBaucham,
      title: 'Love and Marriage: The Other Half',
    }),
    toResult({
      slug: 'love-and-marriage-true-love',
      speaker: voddieBaucham,
      title: 'Love and Marriage: True Love',
    }),
    toResult({
      slug: 'jesus-cares-about-your-marriage',
      speaker: { name: 'Jay Adams', slug: 'jay-adams' },
      title: 'Jesus Cares About Your Marriage',
    }),
  ],
};

export const seriesSample: SampleConversation = {
  answer: 'Five talks, five speakers. Start at the top:',
  isOrdered: true,
  question: 'Walk me through the Five Solas series.',
  results: [
    toResult({
      slug: 'the-glory-of-god-soli-deo-gloria',
      speaker: { name: 'Michael Mahoney', slug: 'michael-mahoney' },
      title: 'The Glory of God (Soli Deo Gloria)',
    }),
    toResult({
      slug: 'the-word-of-god-sola-scriptura',
      speaker: { name: 'Austin Duncan', slug: 'austin-duncan' },
      title: 'The Word of God (Sola Scriptura)',
    }),
    toResult({
      slug: 'the-grace-of-god-sola-gratia',
      speaker: { name: 'Paul Twiss', slug: 'paul-twiss' },
      title: 'The Grace of God (Sola Gratia)',
    }),
    toResult({
      slug: 'the-gospel-of-god-sola-fide',
      speaker: { name: 'Mike Riccardi', slug: 'mike-riccardi' },
      title: 'The Gospel of God (Sola Fide)',
    }),
    toResult({
      slug: 'the-work-of-god-solus-christus',
      speaker: { name: 'Nathan Busenitz', slug: 'nathan-busenitz' },
      title: 'The Work of God (Solus Christus)',
    }),
  ],
};

export const trackSample: SampleConversation = {
  answer: 'Done. I marked it finished and added it to your favorites:',
  note: 'You sign in the first time you save something.',
  question: 'I finished that one. Save it to my favorites too.',
  results: [boastingOnlyInTheCross],
};
