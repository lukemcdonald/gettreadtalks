import {
  Button,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { Link } from '@/components/ui/link';
import {
  seriesSample,
  speakerSample,
  talkSample,
} from '@/features/ai/sample-conversations';

import { AiSurface } from './ai-surface';
import { SampleConversation } from './sample-conversation';

const TABS = [
  {
    conversation: talkSample,
    label: 'Find a talk',
    value: 'talk',
  },
  {
    conversation: speakerSample,
    label: 'Meet a speaker',
    value: 'speaker',
  },
  {
    conversation: seriesSample,
    label: 'Follow a series',
    value: 'series',
  },
] as const;

export function AiBanner() {
  return (
    <AiSurface>
      <Tabs
        className="grid gap-6 lg:grid-cols-5 lg:gap-x-14"
        defaultValue={TABS[0].value}
        orientation="vertical"
      >
        <div className="space-y-6 lg:col-span-2">
          <div className="space-y-3">
            <h2 className="text-3xl font-semibold tracking-tight text-balance">
              Explore the library with AI
            </h2>
            <p className="text-muted-foreground lg:text-lg">
              Talks, clips, speakers, topics and series. Connect your AI app,
              then just ask.
            </p>
          </div>
          <TabsList
            activateOnFocus
            aria-label="What you can ask"
            className="grid w-full grid-cols-3 gap-2 bg-transparent p-0 lg:grid-cols-1 lg:gap-1"
          >
            {TABS.map(({ label, value }) => (
              <TabsTrigger
                className="bg-accent text-foreground h-full px-2 py-3 font-semibold whitespace-normal max-lg:data-[orientation=vertical]:justify-center sm:h-full lg:bg-transparent lg:px-4"
                key={value}
                value={value}
              >
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <div className="bg-background/85 min-h-93 rounded-2xl p-4 sm:min-h-68 sm:p-6 lg:col-span-3 lg:row-span-2 lg:min-h-0 lg:self-center">
          {TABS.map(({ conversation, value }) => (
            <TabsContent key={value} value={value}>
              <SampleConversation conversation={conversation} />
            </TabsContent>
          ))}
        </div>
        <Button
          className="lg:col-span-2 lg:justify-self-start"
          render={<Link href="/ai" />}
          size="lg"
        >
          Set it up
        </Button>
      </Tabs>
    </AiSurface>
  );
}
