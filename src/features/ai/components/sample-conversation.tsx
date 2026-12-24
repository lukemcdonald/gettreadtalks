import type { SampleConversation as SampleConversationData } from '@/features/ai/sample-conversations';
import type { Route } from 'next';

import { Link } from '@/components/ui/link';
import { cn } from '@/utils';

interface SampleConversationProps {
  conversation: SampleConversationData;
}

export function SampleConversation({ conversation }: SampleConversationProps) {
  const { answer, isOrdered, note, question, results } = conversation;
  const List = isOrdered ? 'ol' : 'ul';

  return (
    <div className="flex flex-col gap-4">
      <p className="bg-accent max-w-xs self-end rounded-2xl px-4 py-2.5 sm:max-w-sm">
        {question}
      </p>
      <p>{answer}</p>
      <List
        className={cn(
          'space-y-3 pl-5',
          isOrdered ? 'list-decimal' : 'list-disc'
        )}
      >
        {results.map(({ href, speaker, title }) => (
          <li key={href}>
            <Link
              className="font-medium underline underline-offset-4"
              href={href as Route}
            >
              {title}
            </Link>
            <span className="text-muted-foreground"> by {speaker}</span>
          </li>
        ))}
      </List>
      {!!note && <p className="text-muted-foreground text-sm">{note}</p>}
    </div>
  );
}
