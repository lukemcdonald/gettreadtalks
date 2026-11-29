/// <reference types="vitest/globals" />

import { describe, expect, it, render, screen } from '@/test';

import { TalkStudyContent } from './talk-study-content';

const STUDY = `## Main points

### Point title 3
Body.

## Key passages

### Romans 8:28
Why it matters.

### 1 Corinthians 15:1-4
Why it matters.`;

describe('TalkStudyContent', () => {
  it('links key passage headings to esv.org in a new tab', () => {
    render(<TalkStudyContent body={STUDY} />);

    const romans = screen.getByRole('link', { name: /Romans 8:28/u });
    expect(romans).toHaveAttribute('href', 'https://www.esv.org/Romans+8:28/');
    expect(romans).toHaveAttribute('target', '_blank');
    expect(
      screen.getByRole('link', { name: /1 Corinthians 15:1-4/u })
    ).toHaveAttribute('href', 'https://www.esv.org/1+Corinthians+15:1-4/');
  });

  it('recognizes an indented key passages heading', () => {
    render(
      <TalkStudyContent
        body={'   ## Key passages ##\n\n### Romans 8:28\nWhy it matters.'}
      />
    );

    expect(screen.getByRole('link', { name: /Romans 8:28/u })).toHaveAttribute(
      'href',
      'https://www.esv.org/Romans+8:28/'
    );
  });

  it('leaves headings outside key passages unlinked', () => {
    render(<TalkStudyContent body={STUDY} />);

    expect(
      screen.getByRole('heading', { level: 4, name: 'Point title 3' })
    ).toBeVisible();
    expect(
      screen.queryByRole('link', { name: /Point title/u })
    ).not.toBeInTheDocument();
  });

  it('renders a study without key passages with no links', () => {
    render(<TalkStudyContent body="## Questions\n\n- Why?" />);

    expect(screen.getByTestId('talk-study-content')).toBeVisible();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
