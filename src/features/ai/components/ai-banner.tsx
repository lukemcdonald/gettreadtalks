import {
  Button,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { Link } from '@/components/ui/link';
import {
  findSample,
  planSample,
  seriesSample,
  trackSample,
} from '@/features/ai/sample-conversations';

import { AiSurface } from './ai-surface';
import { SampleConversation } from './sample-conversation';

const TABS = [
  {
    conversation: findSample,
    description: 'Describe your day, a topic or a speaker.',
    label: 'Find a talk',
    value: 'find',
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
        className="grid gap-6 lg:grid-cols-5 lg:gap-x-14 lg:gap-y-8"
        defaultValue={TABS[0].value}
        orientation="vertical"
      >
        <div className="space-y-6 lg:col-span-2 lg:space-y-8">
          <div className="space-y-3">
            <h2 className="text-3xl font-semibold tracking-tight text-balance lg:text-4xl">
              Find your next talk with AI
            </h2>
            <p className="text-muted-foreground lg:text-lg">
              Connect TREAD Talks to Claude, ChatGPT or Cursor, then just ask.
            </p>
          </div>
          <TabsList
            activateOnFocus
            aria-label="What you can ask"
            className="grid w-full grid-cols-2 gap-2 bg-transparent p-0 lg:grid-cols-1 lg:gap-1"
          >
            {TABS.map(({ description, label, value }) => (
              <TabsTrigger
                className="bg-accent h-auto flex-col justify-center gap-0.5 px-3 py-3 whitespace-normal sm:h-auto lg:items-start lg:bg-transparent lg:px-4 lg:text-left"
                key={value}
                value={value}
              >
                <span className="text-foreground text-sm font-semibold lg:text-base">
                  {label}
                </span>
                <span className="text-muted-foreground hidden text-sm font-normal lg:block">
                  {description}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <div className="bg-background/85 min-h-120 rounded-2xl p-4 sm:min-h-96 sm:p-6 lg:col-span-3 lg:row-span-2">
          {TABS.map(({ conversation, value }) => (
            <TabsContent key={value} value={value}>
              <SampleConversation conversation={conversation} />
            </TabsContent>
          ))}
        </div>
        <Button
          className="lg:col-span-2 lg:justify-self-start"
          data-testid="ai-banner-setup"
          render={<Link href="/ai" />}
          size="lg"
        >
          Set it up
        </Button>
      </Tabs>
    </AiSurface>
  );
}
