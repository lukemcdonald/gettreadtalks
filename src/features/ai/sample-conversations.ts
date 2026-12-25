import { buildClipPath } from '@/features/clips/utils';
import { buildSpeakerPath } from '@/features/speakers/utils';
import { buildTalkPath } from '@/features/talks/utils';

export interface SampleConversation {
  answer: string;
  note?: string;
  question: string;
  results: { detail: string; href: string; title: string }[];
}

interface SampleTalk {
  slug: string;
  speaker: string;
  speakerSlug: string;
  title: string;
}

function toTalkResult({ slug, speaker, speakerSlug, title }: SampleTalk) {
  return {
    detail: `by ${speaker}`,
    href: buildTalkPath({ slug, speaker: { slug: speakerSlug } }),
    title,
  };
}

const boastingInTheCross = toTalkResult({
  slug: 'boasting-only-in-the-cross',
  speaker: 'John Piper',
  speakerSlug: 'john-piper',
  title: 'Boasting Only in the Cross',
});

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
    boastingInTheCross,
    toTalkResult({
      slug: 'the-gift-of-god',
      speaker: 'Martin Loyd-Jones',
      speakerSlug: 'martin-loyd-jones',
      title: 'The Gift of God',
    }),
  ],
};

export const planSample: SampleConversation = {
  answer: 'One talk a day:',
  question: 'Plan five days of listening on marriage.',
  results: [
    toTalkResult({
      slug: 'love-and-marriage-in-the-beginning',
      speaker: 'Voddie Baucham',
      speakerSlug: 'voddie-baucham',
      title: 'Love and Marriage: In the Beginning',
    }),
    toTalkResult({
      slug: 'love-and-marriage-the-better-half',
      speaker: 'Voddie Baucham',
      speakerSlug: 'voddie-baucham',
      title: 'Love and Marriage: The Better Half',
    }),
    toTalkResult({
      slug: 'love-and-marriage-the-other-half',
      speaker: 'Voddie Baucham',
      speakerSlug: 'voddie-baucham',
      title: 'Love and Marriage: The Other Half',
    }),
    toTalkResult({
      slug: 'love-and-marriage-true-love',
      speaker: 'Voddie Baucham',
      speakerSlug: 'voddie-baucham',
      title: 'Love and Marriage: True Love',
    }),
    toTalkResult({
      slug: 'jesus-cares-about-your-marriage',
      speaker: 'Jay Adams',
      speakerSlug: 'jay-adams',
      title: 'Jesus Cares About Your Marriage',
    }),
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
  answer: 'Five talks, five speakers. Start at the top:',
  question: 'Walk me through the Five Solas series.',
  results: [
    toTalkResult({
      slug: 'the-glory-of-god-soli-deo-gloria',
      speaker: 'Michael Mahoney',
      speakerSlug: 'michael-mahoney',
      title: 'The Glory of God (Soli Deo Gloria)',
    }),
    toTalkResult({
      slug: 'the-word-of-god-sola-scriptura',
      speaker: 'Austin Duncan',
      speakerSlug: 'austin-duncan',
      title: 'The Word of God (Sola Scriptura)',
    }),
    toTalkResult({
      slug: 'the-grace-of-god-sola-gratia',
      speaker: 'Paul Twiss',
      speakerSlug: 'paul-twiss',
      title: 'The Grace of God (Sola Gratia)',
    }),
    toTalkResult({
      slug: 'the-gospel-of-god-sola-fide',
      speaker: 'Mike Riccardi',
      speakerSlug: 'mike-riccardi',
      title: 'The Gospel of God (Sola Fide)',
    }),
    toTalkResult({
      slug: 'the-work-of-god-solus-christus',
      speaker: 'Nathan Busenitz',
      speakerSlug: 'nathan-busenitz',
      title: 'The Work of God (Solus Christus)',
    }),
  ],
};

export const trackSample: SampleConversation = {
  answer: 'Done. It’s marked finished and in your favorites:',
  note: 'You sign in the first time you save something.',
  question: 'I finished Boasting Only in the Cross. Add it to my favorites.',
  results: [boastingInTheCross],
};
