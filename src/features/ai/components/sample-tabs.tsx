import type { SampleConversation as SampleConversationData } from '@/features/ai/sample-conversations';

import { TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { cn } from '@/utils';

import { SampleConversation } from './sample-conversation';

export interface SampleTab {
  conversations: SampleConversationData[];
  description: string;
  label: string;
  value: string;
}

interface SampleTabsProps {
  className?: string;
  tabs: SampleTab[];
}

/** Filled tabs for a vertical `Tabs`: a list on desktop, wrapped labels on phones. */
export function SampleTabsList({ className, tabs }: SampleTabsProps) {
  return (
    <TabsList
      activateOnFocus
      aria-label="What you can ask"
      className={cn(
        'w-full flex-wrap gap-2 bg-transparent p-0 *:data-[slot=tab-indicator]:rounded-xl max-lg:data-[orientation=vertical]:flex-row lg:flex-nowrap',
        className
      )}
    >
      {tabs.map(({ description, label, value }) => (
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
  );
}

export function SampleTabsPanel({ className, tabs }: SampleTabsProps) {
  return (
    <div
      className={cn(
        'lg:to-background/60 lg:rounded-2xl lg:bg-linear-to-r lg:from-transparent lg:py-6 lg:pr-6',
        className
      )}
    >
      {tabs.map(({ conversations, value }) => (
        <TabsContent className="space-y-6" key={value} value={value}>
          {conversations.map((conversation) => (
            <SampleConversation
              conversation={conversation}
              key={conversation.question}
            />
          ))}
        </TabsContent>
      ))}
    </div>
  );
}
