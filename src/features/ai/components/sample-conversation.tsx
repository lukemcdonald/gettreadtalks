import type { SampleConversation as SampleConversationData } from '@/features/ai/sample-conversations';
import type { Route } from 'next';

import { Link } from '@/components/ui/link';

interface SampleConversationProps {
  conversation: SampleConversationData;
}

export function SampleConversation({ conversation }: SampleConversationProps) {
  const { answer, note, question, results } = conversation;

  return (
    <div className="flex flex-col gap-4">
      <p className="bg-accent max-w-xs self-end rounded-2xl px-4 py-2.5 sm:max-w-sm">
        {question}
      </p>
      <p>{answer}</p>
      <ul className="list-disc space-y-3 pl-5">
        {results.map(({ detail, href, title }) => (
          <li key={href}>
            <Link
              className="font-medium underline underline-offset-4"
              href={href as Route}
            >
              {title}
            </Link>
            <span className="text-muted-foreground"> {detail}</span>
          </li>
        ))}
      </ul>
      {!!note && <p className="text-muted-foreground text-sm">{note}</p>}
    </div>
  );
}
