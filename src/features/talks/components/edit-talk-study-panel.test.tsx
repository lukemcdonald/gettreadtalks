/// <reference types="vitest/globals" />

import { describe, expect, it, render, screen } from '@/test';

import {
  TalkStudyBodyField,
  useTalkStudyEditorForm,
} from './edit-talk-study-panel';

vi.mock('@/features/talks/actions/update-talk-study', () => ({
  updateTalkFeatureAction: vi.fn(),
}));

function StudyEditor({ feature }: { feature: { body?: string } | null }) {
  const form = useTalkStudyEditorForm(feature);

  return <TalkStudyBodyField control={form.control} warningText={null} />;
}

describe('talk study editor', () => {
  it('keeps typed study edits when a live draft arrives', async () => {
    const view = render(<StudyEditor feature={null} />);
    const field = screen.getByTestId('talk-study-field');

    await view.type(field, 'My unsaved study');
    view.rerender(<StudyEditor feature={{ body: 'Generated study.' }} />);

    expect(screen.getByTestId('talk-study-field')).toHaveValue(
      'My unsaved study'
    );
  });
});
