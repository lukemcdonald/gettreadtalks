import type { SampleTab } from './sample-tabs';

import { ArrowRightIcon } from 'lucide-react';

import { Tabs } from '@/components/ui';
import { Link } from '@/components/ui/link';
import {
  seriesSample,
  speakerSample,
  talkSample,
  trackSample,
} from '@/features/ai/sample-conversations';

import { AiSurface } from './ai-surface';
import { SampleTabsList, SampleTabsPanel } from './sample-tabs';

const TABS: SampleTab[] = [
  {
    conversations: [talkSample],
    description: 'Describe your day or name a topic.',
    label: 'Find a talk',
    value: 'talk',
  },
  {
    conversations: [speakerSample],
    description: 'See who teaches on what.',
    label: 'Discover a speaker',
    value: 'speaker',
  },
  {
    conversations: [seriesSample],
    description: 'Hear a whole collection, talk by talk.',
    label: 'Follow a series',
    value: 'series',
  },
  {
    conversations: [trackSample],
    description: 'Save favorites and mark talks finished.',
    label: 'Keep track',
    value: 'track',
  },
];

export function AiBanner() {
  return (
    <AiSurface>
      <Tabs
        className="grid gap-6 lg:grid-cols-5 lg:gap-x-10 lg:gap-y-8"
        defaultValue={TABS[0].value}
        orientation="vertical"
      >
        <div className="space-y-3 lg:col-span-4">
          <h2 className="text-3xl font-semibold tracking-tight text-balance lg:text-4xl">
            Explore the library with AI
          </h2>
          <p className="text-muted-foreground lg:text-lg">
            Talks, clips, speakers, topics and series. Connect your AI app, then
            just ask.
          </p>
        </div>
        <SampleTabsList className="lg:col-span-2" tabs={TABS} />
        <SampleTabsPanel
          className="min-h-110 sm:min-h-68 lg:col-span-3 lg:min-h-80"
          tabs={TABS}
        />
        <Link
          className="-my-2.5 inline-flex items-center gap-2 justify-self-start py-2.5 font-medium underline-offset-4 hover:underline lg:col-start-5 lg:row-start-1 lg:self-end lg:justify-self-end"
          href="/ai"
        >
          Set it up
          <ArrowRightIcon aria-hidden="true" className="size-4" />
        </Link>
      </Tabs>
    </AiSurface>
  );
}
