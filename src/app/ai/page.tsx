import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { SectionIntro } from '@/components/section-intro';
import { Container, Section } from '@/components/ui';
import { AiSurface } from '@/features/ai/components/ai-surface';
import { ConnectSteps } from '@/features/ai/components/connect-steps';
import { CopyLine } from '@/features/ai/components/copy-line';
import { SampleConversation } from '@/features/ai/components/sample-conversation';
import {
  seriesSample,
  speakerSample,
  talkSample,
  trackSample,
} from '@/features/ai/sample-conversations';
import { buildAbsoluteUrl } from '@/lib/entities/paths';
import { buildPageMetadata } from '@/lib/metadata';

const MCP_URL = buildAbsoluteUrl('/mcp');
const PAGE_DESCRIPTION =
  'Talks, clips, speakers, topics and series. Connect Claude, ChatGPT or Cursor, then just ask.';
const PAGE_TITLE = 'Explore the library with AI';

const PROMPT_GROUPS = [
  {
    heading: 'Find',
    prompts: [
      'Find a clip about joy.',
      'Plan five days of listening on marriage.',
      'I’m anxious about tomorrow. What should I hear?',
    ],
  },
  {
    heading: 'Explore',
    prompts: [
      speakerSample.question,
      seriesSample.question,
      'What topics can I explore?',
    ],
  },
  {
    heading: 'Keep track',
    prompts: [
      'Save that talk to my favorites.',
      'Mark it finished.',
      'What have I finished lately?',
    ],
  },
] as const;

const TOOLS = [
  { name: 'search_talks', summary: 'Talks by text, speaker, or topic.' },
  {
    name: 'get_talk',
    summary: 'One talk with speaker, topics, collection, and clips.',
  },
  { name: 'get_collection', summary: 'One collection and its talks.' },
  { name: 'get_clip', summary: 'One clip with speaker and parent talk.' },
  {
    name: 'list_speakers',
    summary: 'Speakers with published talks or clips.',
  },
  { name: 'list_topics', summary: 'Topics with published talks.' },
  { name: 'list_collections', summary: 'Collections with published talks.' },
  { name: 'list_clips', summary: 'Clips by text or speaker.' },
  {
    name: 'list_my_favorites',
    summary: 'Your favorite talks, speakers, and clips.',
  },
  {
    name: 'list_my_finished_talks',
    summary: 'Talks you have finished, newest first.',
  },
  {
    name: 'favorite_talk / unfavorite_talk',
    summary: 'Add or remove a favorite talk.',
  },
  {
    name: 'finish_talk / unfinish_talk',
    summary: 'Mark a talk finished or not finished.',
  },
] as const;

export const metadata: Metadata = buildPageMetadata({
  canonical: '/ai',
  description: PAGE_DESCRIPTION,
  title: PAGE_TITLE,
});

export default function AiPage() {
  return (
    <Section render={<article />} spacing="xl">
      <Container className="space-y-12 lg:space-y-20">
        <AiSurface preload>
          <div className="grid gap-6 lg:grid-cols-5 lg:gap-10">
            <div className="space-y-3 lg:col-span-2">
              <h1 className="text-3xl font-semibold tracking-tight text-balance lg:text-4xl">
                {PAGE_TITLE}
              </h1>
              <p className="text-muted-foreground text-pretty lg:text-lg">
                {PAGE_DESCRIPTION}
              </p>
            </div>
            <div className="bg-background/85 space-y-6 rounded-2xl p-4 sm:p-6 lg:col-span-3">
              <SampleConversation conversation={talkSample} />
              <SampleConversation conversation={trackSample} />
            </div>
          </div>
        </AiSurface>

        <PageRow
          description={
            <>
              <strong>Use your own words.</strong> Or copy one of these.
            </>
          }
          heading="Just ask"
        >
          <dl className="divide-y border-y">
            {PROMPT_GROUPS.map(({ heading, prompts }) => (
              <div className="grid sm:grid-cols-5 sm:gap-4" key={heading}>
                <dt className="pt-3 font-semibold sm:col-span-2 sm:pb-3">
                  {heading}
                </dt>
                <dd className="sm:col-span-3">
                  <ul className="divide-y">
                    {prompts.map((prompt) => (
                      <li key={prompt}>
                        <CopyLine text={prompt}>“{prompt}”</CopyLine>
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
        </PageRow>

        <PageRow
          aside={
            <div className="border-y text-sm">
              <CopyLine testId="copy-mcp-url" text={MCP_URL}>
                {MCP_URL.replace('https://', '')}
              </CopyLine>
            </div>
          }
          description={
            <>
              <strong>Copy the address.</strong> Then add it to your app.
            </>
          }
          heading="Connect once"
        >
          <ConnectSteps mcpUrl={MCP_URL} />
        </PageRow>

        <PageRow
          description={
            <>
              <strong>Search free.</strong> Sign in to save.
            </>
          }
          heading="Your account"
        >
          <p>
            Searching needs no account. The first time you use your favorites or
            finished talks, your app asks you to sign in to TREAD Talks and
            approve it.
          </p>
        </PageRow>

        <PageRow
          description={
            <>
              <strong>Curious how it works?</strong> The tools your app can use.
            </>
          }
          heading="Under the hood"
        >
          <dl className="divide-y border-y">
            {TOOLS.map(({ name, summary }) => (
              <div
                className="grid gap-1 py-3 sm:grid-cols-5 sm:items-baseline sm:gap-4"
                key={name}
              >
                <dt className="font-mono text-sm sm:col-span-2">{name}</dt>
                <dd className="text-muted-foreground sm:col-span-3">
                  {summary}
                </dd>
              </div>
            ))}
          </dl>
        </PageRow>
      </Container>
    </Section>
  );
}

interface PageRowProps {
  aside?: ReactNode;
  children: ReactNode;
  description: ReactNode;
  heading: string;
}

function PageRow({ aside, children, description, heading }: PageRowProps) {
  return (
    <section className="grid gap-4 lg:grid-cols-12 lg:gap-8">
      <header className="space-y-4 lg:col-span-3">
        <SectionIntro description={description} title={heading} />
        {aside}
      </header>
      <div className="min-w-0 lg:col-span-9">{children}</div>
    </section>
  );
}
