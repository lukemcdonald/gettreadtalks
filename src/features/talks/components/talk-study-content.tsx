import type { ReactNode } from 'react';
import type { Components } from 'react-markdown';

import { ExternalLinkIcon } from 'lucide-react';
import { isValidElement } from 'react';
import Markdown from 'react-markdown';

import { Link } from '@/components/ui/link';
import { slugify } from '@/convex/lib/utils';
import { buildEsvPassageUrl } from '@/lib/scripture';
import { cn } from '@/utils';

const STUDY_MARKDOWN_ELEMENTS = [
  'br',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'li',
  'ol',
  'p',
  'strong',
  'ul',
];

function getText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }

  if (Array.isArray(node)) {
    return node.map(getText).join('');
  }

  if (isValidElement<{ children?: ReactNode }>(node)) {
    return getText(node.props.children);
  }

  return '';
}

function StudyPartHeading({ children }: { children?: ReactNode }) {
  return (
    <h3
      className="mt-12 scroll-mt-24 text-lg font-semibold tracking-tight first:mt-0"
      id={slugify(getText(children))}
    >
      {children}
    </h3>
  );
}

function StudyItemHeading({ children }: { children?: ReactNode }) {
  return <h4 className="mt-5 font-semibold [h3+&]:mt-4">{children}</h4>;
}

function PassageHeading({ children }: { children?: ReactNode }) {
  return (
    <StudyItemHeading>
      <Link
        className="decoration-input hover:decoration-foreground inline-flex items-center gap-1.5 underline underline-offset-4 transition-colors"
        href={buildEsvPassageUrl(getText(children))}
        target="_blank"
      >
        {children}
        <ExternalLinkIcon className="size-3.5" />
      </Link>
    </StudyItemHeading>
  );
}

const STUDY_BLOCK_CLASS_NAME = 'mt-1 [h3+&]:mt-4';

const studyMarkdownComponents: Components = {
  h1: StudyPartHeading,
  h2: StudyPartHeading,
  h3: StudyItemHeading,
  h4: StudyItemHeading,
  h5: StudyItemHeading,
  h6: StudyItemHeading,
  li: ({ children }) => <li>{children}</li>,
  ol: ({ children }) => (
    <ol className={cn(STUDY_BLOCK_CLASS_NAME, 'list-decimal space-y-2 pl-5')}>
      {children}
    </ol>
  ),
  p: ({ children }) => <p className={STUDY_BLOCK_CLASS_NAME}>{children}</p>,
  ul: ({ children }) => (
    <ul className={cn(STUDY_BLOCK_CLASS_NAME, 'list-disc space-y-2 pl-5')}>
      {children}
    </ul>
  ),
};

const passageMarkdownComponents: Components = {
  ...studyMarkdownComponents,
  h3: PassageHeading,
};

// Same `##` heading grammar as getStudyJumpLinks: up to 3 leading spaces, optional closing #s.
const PART_HEADING_START = /^(?= {0,3}##[ \t])/mu;
const KEY_PASSAGES_HEADING = /^ {0,3}##[ \t]+Key passages[ \t#]*$/imu;

export function TalkStudyContent({ body }: { body?: string | null }) {
  const markdown = body?.trim();

  if (!markdown) {
    return null;
  }

  return (
    <div
      className="text-foreground max-w-prose text-base leading-7"
      data-testid="talk-study-content"
    >
      {/* Split at part headings so only Key passages items become links. */}
      {markdown.split(PART_HEADING_START).map((part, index) => (
        <Markdown
          allowedElements={STUDY_MARKDOWN_ELEMENTS}
          components={
            KEY_PASSAGES_HEADING.test(part)
              ? passageMarkdownComponents
              : studyMarkdownComponents
          }
          key={`${index}:${part}`}
          skipHtml
          unwrapDisallowed
        >
          {part}
        </Markdown>
      ))}
    </div>
  );
}
