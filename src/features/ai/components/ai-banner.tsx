import { ArrowRightIcon } from 'lucide-react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { Link } from '@/components/ui/link';
import {
  planSample,
  seriesSample,
  speakerSample,
  talkSample,
  trackSample,
} from '@/features/ai/sample-conversations';

import { AiSurface } from './ai-surface';
import { SampleConversation } from './sample-conversation';

const TABS = [
  {
    conversation: talkSample,
    description: 'Describe your day or name a topic.',
    label: 'Find a talk',
    value: 'talk',
  },
  {
    conversation: speakerSample,
    description: 'See who teaches on what.',
    label: 'Meet a speaker',
    value: 'speaker',
  },
  {
    conversation: planSample,
    description: 'Turn a subject into a few days of talks.',
    label: 'Plan your listening',
    value: 'plan',
  },
  {
    conversation: seriesSample,
    description: 'Hear a whole collection, talk by talk.',
    label: 'Follow a series',
    value: 'series',
  },
  {
    conversation: trackSample,
    description: 'Save favorites and mark talks finished.',
    label: 'Keep track',
    value: 'track',
  },
] as const;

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
        <TabsList
          activateOnFocus
          aria-label="What you can ask"
          className="w-full flex-wrap gap-2 bg-transparent p-0 *:data-[slot=tab-indicator]:rounded-xl max-lg:data-[orientation=vertical]:flex-row lg:col-span-2 lg:flex-nowrap"
        >
          {TABS.map(({ description, label, value }) => (
            <TabsTrigger
              className="bg-accent not-data-active:hover:bg-foreground/10 data-active:bg-foreground/15 h-auto flex-col gap-0.5 rounded-xl px-4 py-3 whitespace-normal data-[orientation=vertical]:justify-center max-lg:data-[orientation=vertical]:w-auto sm:h-auto lg:items-start lg:text-left"
              key={value}
              value={value}
            >
              <span className="text-foreground text-sm font-semibold lg:text-base">
                {label}
              </span>
              <span className="text-foreground/75 hidden text-sm font-normal lg:block">
                {description}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="bg-background/85 min-h-120 rounded-2xl p-4 sm:min-h-80 sm:p-6 lg:col-span-3">
          {TABS.map(({ conversation, value }) => (
            <TabsContent key={value} value={value}>
              <SampleConversation conversation={conversation} />
            </TabsContent>
          ))}
        </div>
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
