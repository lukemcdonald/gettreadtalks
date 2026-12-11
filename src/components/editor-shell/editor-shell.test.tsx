import { describe, expect, it, render, screen } from '@/test';

import { EditorShell } from './editor-shell';

describe('EditorShell', () => {
  it('shows the status badge after the one heading', () => {
    render(
      <EditorShell
        actions={null}
        backHref="/manage/talks"
        backLabel="Talks"
        status="draft"
        title="Justification by Faith Alone"
      >
        <p>Content</p>
      </EditorShell>
    );

    const heading = screen.getByRole('heading', { level: 1 });

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(heading).toHaveTextContent('Justification by Faith Alone');
    expect(screen.getByText('Draft')).toBeVisible();
  });
});
