import { buildClipPath } from '@/features/clips/utils';
import { buildSpeakerPath } from '@/features/speakers/utils';
import { buildTalkPath } from '@/features/talks/utils';

export interface SampleConversation {
  answer: string;
  /** The talk the answer opens with, linked. */
  answerTalk?: { href: string; title: string };
  closing?: string;
  note?: string;
  question: string;
  results: { detail: string; href?: string; title: string }[];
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

const gospelOfGod = toTalkResult({
  slug: 'the-gospel-of-god-sola-fide',
  speaker: 'Mike Riccardi',
  speakerSlug: 'mike-riccardi',
  title: 'The Gospel of God (Sola Fide)',
});

const SAVE_NOTE = 'You sign in the first time you save something.';

export const talkSample: SampleConversation = {
  answer: 'Here’s a clip and two talks to keep it going:',
  question: 'I’m full of joy today. What should I listen to?',
  results: [
    {
      detail: 'is a John Piper clip',
      href: buildClipPath({
        slug: 'your-invincible-joy-is-as-close-as-the-risen-christ',
      }),
      title: 'Your Invincible Joy is as Close as the Risen Christ',
    },
    {
      ...boastingInTheCross,
      detail: 'is John Piper on the one passion worth living for',
    },
    {
      detail: 'is Martyn Lloyd-Jones on Romans 6:23',
      href: buildTalkPath({
        slug: 'the-gift-of-god',
        speaker: { slug: 'martin-loyd-jones' },
      }),
      title: 'The Gift of God',
    },
  ],
};

export const speakerSample: SampleConversation = {
  answer: 'Three speakers, three ways in:',
  question: 'Who teaches on prayer?',
  results: [
    {
      detail: 'on praying daily, with a list',
      href: buildSpeakerPath({ slug: 'rt-kendall' }),
      title: 'RT Kendall',
    },
    {
      detail: 'on why Jesus slipped away to pray',
      href: buildSpeakerPath({ slug: 'paul-washer' }),
      title: 'Paul Washer',
    },
    {
      detail: 'on what prayer is and why we do it',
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
    gospelOfGod,
    toTalkResult({
      slug: 'the-work-of-god-solus-christus',
      speaker: 'Nathan Busenitz',
      speakerSlug: 'nathan-busenitz',
      title: 'The Work of God (Solus Christus)',
    }),
  ],
};

export const talkFollowUpSample: SampleConversation = {
  answer: 'is in your favorites. Two more that fit:',
  answerTalk: boastingInTheCross,
  closing: 'Want me to plan a week of listening around these?',
  note: SAVE_NOTE,
  question: 'Save the Piper sermon. What’s next?',
  results: [
    {
      detail: 'is Shai Linne on Philippians 3',
      href: buildTalkPath({
        slug: 'the-essence-of-true-christianity',
        speaker: { slug: 'shai-linne' },
      }),
      title: 'The Essence of True Christianity',
    },
    {
      detail: 'is the full sermon behind that joy clip',
      href: buildTalkPath({
        slug: 'radical-effects-of-the-resurrection',
        speaker: { slug: 'john-piper' },
      }),
      title: 'Radical Effects of the Resurrection',
    },
  ],
};

export const speakerFollowUpSample: SampleConversation = {
  answer: 'answers three big questions:',
  answerTalk: toTalkResult({
    slug: 'pray-like-this-hallowed-be-your-name',
    speaker: 'John Piper',
    speakerSlug: 'john-piper',
    title: 'Pray Like This: ‘Hallowed Be Your Name’',
  }),
  closing: 'Start here if you want the basics of prayer in one sitting.',
  question: 'Tell me about the John Piper one.',
  results: [
    {
      detail: 'Asking, praising, thanking, confessing, even honest complaint.',
      title: 'What is prayer?',
    },
    {
      detail: 'Alone, with family, with the church, and all day long.',
      title: 'Where do we pray?',
    },
    {
      detail: 'God commands it, it fills our joy, and it changes things.',
      title: 'Why pray?',
    },
  ],
};

export const seriesFollowUpSample: SampleConversation = {
  answer: 'is the one. Mike Riccardi covers:',
  answerTalk: gospelOfGod,
  question: 'Which one is about being right with God?',
  results: [
    {
      detail: 'God declares you righteous, like a judge in court.',
      title: 'The verdict.',
    },
    {
      detail: 'Your sin counted to Christ, his obedience counted to you.',
      title: 'The exchange.',
    },
    {
      detail: 'Faith alone, not works.',
      title: 'The way in.',
    },
  ],
};

export const trackSample: SampleConversation = {
  answer: 'Done. It’s marked finished and in your favorites:',
  note: SAVE_NOTE,
  question: 'I finished Boasting Only in the Cross. Add it to my favorites.',
  results: [boastingInTheCross],
};
