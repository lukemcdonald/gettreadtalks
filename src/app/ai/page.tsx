import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { PageHeader } from '@/components/page-header';
import { Button, Container, Section } from '@/components/ui';
import { Link } from '@/components/ui/link';
import { AiSurface } from '@/features/ai/components/ai-surface';
import { ConnectSteps } from '@/features/ai/components/connect-steps';
import { SampleConversation } from '@/features/ai/components/sample-conversation';
import {
  planSample,
  seriesSample,
  speakerSample,
  talkSample,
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
      planSample.question,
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
          <div className="grid gap-6 lg:grid-cols-5 lg:items-center lg:gap-14">
            <div className="space-y-6 lg:col-span-2">
              <PageHeader
                description={PAGE_DESCRIPTION}
                size="lg"
                title={PAGE_TITLE}
              />
              <Button render={<Link href="#connect" />} size="lg">
                Set it up
              </Button>
            </div>
            <div className="bg-background/85 rounded-2xl p-4 sm:p-6 lg:col-span-3">
              <SampleConversation conversation={talkSample} />
            </div>
          </div>
        </AiSurface>

        <PageRow
          description="These are a start."
          lead="Use your own words."
          heading="Just ask"
        >
          <div className="grid gap-8 sm:grid-cols-3">
            {PROMPT_GROUPS.map(({ heading, prompts }) => (
              <div className="space-y-3" key={heading}>
                <h3 className="font-semibold">{heading}</h3>
                <ul className="space-y-3">
                  {prompts.map((prompt) => (
                    <li key={prompt}>“{prompt}”</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </PageRow>

        <PageRow
          description="Then add it to your app."
          lead="Copy the address."
          heading="Connect once"
          id="connect"
        >
          <ConnectSteps mcpUrl={MCP_URL} />
        </PageRow>

        <PageRow
          description="Sign in to save."
          heading="Your account"
          lead="Search free."
        >
          <p>
            Searching needs no account. The first time you use your favorites or
            finished talks, your app asks you to sign in to TREAD Talks and
            approve it.
          </p>
        </PageRow>

        <PageRow
          description="Every tool your app can use."
          lead="Curious how it works?"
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
  children: ReactNode;
  description: string;
  heading: string;
  id?: string;
  lead: string;
}

function PageRow({ children, description, heading, id, lead }: PageRowProps) {
  return (
    <section
      className="grid scroll-mt-24 gap-4 lg:grid-cols-12 lg:gap-8"
      id={id}
    >
      <header className="text-muted-foreground space-y-3 lg:col-span-3">
        <h2 className="text-xs font-semibold tracking-wide uppercase">
          {heading}
        </h2>
        <p className="text-sm leading-relaxed text-pretty sm:text-base">
          <strong>{lead}</strong> {description}
        </p>
      </header>
      <div className="min-w-0 lg:col-span-9">{children}</div>
    </section>
  );
}
