/// <reference types="vitest/globals" />

import type { Talk, TalkWithTopicIds } from '@/features/talks/types';

import { getFunctionName } from 'convex/server';

import { describe, expect, it, render, screen, waitFor, within } from '@/test';

import { TalkEditor } from './talk-editor';

const {
  publishTalkAction,
  queryResults,
  updateTalkAction,
  updateTalkFeatureAction,
  updateTalkTranscript,
} = vi.hoisted(() => ({
  publishTalkAction: vi.fn(),
  queryResults: new Map<string, unknown>(),
  updateTalkAction: vi.fn(),
  updateTalkFeatureAction: vi.fn(),
  updateTalkTranscript: vi.fn(),
}));

vi.mock('convex/react', () => ({
  useAction: () => vi.fn(),
  useMutation: (mutation: Parameters<typeof getFunctionName>[0]) =>
    getFunctionName(mutation) === 'talks:updateTalkTranscript'
      ? updateTalkTranscript
      : vi.fn(),
  useQuery: (query: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === 'skip' ? undefined : queryResults.get(getFunctionName(query)),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/manage/talks/talks:the-cross',
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock('@/features/talks/actions/publish-talk', () => ({
  publishTalkAction,
}));

vi.mock('@/features/talks/actions/update-talk', () => ({
  updateTalkAction,
}));

vi.mock('@/features/talks/actions/update-talk-study', () => ({
  updateTalkFeatureAction,
}));

vi.mock('@/features/talks/actions/update-talks-cache', () => ({
  updateTalksCacheAction: vi.fn(),
}));

vi.mock('@/features/speakers/actions/create-speaker', () => ({
  createSpeakerAction: vi.fn(),
}));

const speakerId = 'speakers:example' as Talk['speakerId'];

const talk = {
  _creationTime: 0,
  _id: 'talks:the-cross' as TalkWithTopicIds['_id'],
  mediaUrl: 'https://example.com/talk',
  slug: 'the-cross',
  speakerId,
  status: 'backlog',
  title: 'The Cross',
  topicIds: [],
} as TalkWithTopicIds;

function renderEditor({
  detailSuggestions,
  status = 'backlog',
  statusPrefill,
}: {
  detailSuggestions?: Talk['detailSuggestions'];
  status?: Talk['status'];
  statusPrefill?: 'archived';
} = {}) {
  const editorTalk = { ...talk, status };

  queryResults.set('talks:getTalk', { ...editorTalk, detailSuggestions });

  const view = render(
    <TalkEditor
      collections={[]}
      speakers={[]}
      statusPrefill={statusPrefill}
      talk={editorTalk}
      topics={[]}
    />
  );

  return {
    ...view,
    rerenderEditor: () => {
      view.rerender(
        <TalkEditor
          collections={[]}
          speakers={[]}
          statusPrefill={statusPrefill}
          talk={editorTalk}
          topics={[]}
        />
      );
    },
  };
}

function saveSucceeds() {
  updateTalkAction.mockResolvedValue({
    data: { talkId: talk._id },
    success: true,
  });
  updateTalkFeatureAction.mockResolvedValue({
    data: { talkId: talk._id },
    success: true,
  });
}

describe('TalkEditor', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/manage/talks/talks:the-cross');
    queryResults.clear();
    publishTalkAction.mockReset();
    updateTalkAction.mockReset();
    updateTalkFeatureAction.mockReset();
    updateTalkTranscript.mockReset();
  });

  it('fills suggested details as unsaved edits and explains a disabled Suggest details', async () => {
    const { click } = renderEditor({
      detailSuggestions: {
        scripture: 'Romans 8',
        status: 'ready',
        title: 'No Condemnation',
      },
    });

    expect(
      screen.getByRole('button', { name: 'Suggest details' })
    ).toBeDisabled();
    expect(screen.getByTestId('suggest-details-status')).toHaveTextContent(
      'Suggest details needs a transcript.'
    );

    await click(screen.getByRole('button', { name: 'Use suggested title' }));
    await click(
      screen.getByRole('button', { name: 'Use suggested scripture' })
    );

    expect(screen.getByLabelText(/^Title/u)).toHaveValue('No Condemnation');
    expect(screen.getByRole('textbox', { name: /Scripture/u })).toHaveValue(
      'Romans 8'
    );
    expect(screen.getByTestId('editor-save-state')).toHaveTextContent(
      'Unsaved changes'
    );
    expect(updateTalkAction).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', { name: 'Use suggested title' })
    ).toBeNull();
  });

  it('stays on the Content tab and shows Saved after saving', async () => {
    saveSucceeds();
    const { click, type } = renderEditor();

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');

    expect(screen.getByTestId('editor-save-state')).toHaveTextContent(
      'Unsaved changes'
    );

    await click(screen.getByTestId('editor-save'));

    await waitFor(() => {
      expect(screen.getByTestId('editor-save-state')).toHaveTextContent(
        'Saved'
      );
    });
    expect(screen.getByTestId('edit-talk-tab-content')).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(updateTalkAction).toHaveBeenCalledTimes(1);
    expect(updateTalkFeatureAction).not.toHaveBeenCalled();
  });

  it('keeps study edits across tabs and saves the study once', async () => {
    saveSucceeds();
    const { click, type } = renderEditor();

    await click(screen.getByTestId('edit-talk-tab-study'));
    await type(screen.getByTestId('talk-study-field'), 'My study');
    await click(screen.getByTestId('edit-talk-tab-content'));
    await click(screen.getByTestId('edit-talk-tab-study'));

    expect(screen.getByTestId('talk-study-field')).toHaveValue('My study');

    await click(screen.getByTestId('editor-save'));

    await waitFor(() => {
      expect(updateTalkFeatureAction).toHaveBeenCalledTimes(1);
    });
    expect(updateTalkFeatureAction).toHaveBeenCalledWith(
      expect.objectContaining({ body: 'My study' }),
      talk._id
    );
    expect(updateTalkAction).not.toHaveBeenCalled();
  });

  it('stops at a failed details save and shows the error on Content', async () => {
    updateTalkAction.mockResolvedValue({
      errors: { _form: 'Could not save the talk' },
      success: false,
    });
    const { click, type } = renderEditor();

    await click(screen.getByTestId('edit-talk-tab-study'));
    await type(screen.getByTestId('talk-study-field'), 'My study');
    await click(screen.getByTestId('edit-talk-tab-content'));
    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await click(screen.getByTestId('editor-save'));

    expect(
      await screen.findByText('Could not save the talk')
    ).toBeInTheDocument();
    expect(updateTalkFeatureAction).not.toHaveBeenCalled();
  });

  it('names a failed study save and opens the Study tab from the sidebar', async () => {
    updateTalkFeatureAction.mockResolvedValue({
      errors: { _form: 'Could not save the study' },
      success: false,
    });
    const { click, type } = renderEditor();

    await click(screen.getByTestId('edit-talk-tab-study'));
    await type(screen.getByTestId('talk-study-field'), 'My study');
    await click(screen.getByTestId('edit-talk-tab-content'));
    await click(screen.getByTestId('editor-save'));

    const notice = await screen.findByTestId('editor-save-failed');

    expect(notice).toHaveTextContent('Study not saved');

    await click(within(notice).getByRole('button'));

    expect(screen.getByTestId('edit-talk-study-panel')).toBeInTheDocument();
    expect(screen.getByText('Could not save the study')).toBeInTheDocument();
  });

  it('saves the transcript after the details and study', async () => {
    saveSucceeds();
    updateTalkTranscript.mockResolvedValue(null);
    queryResults.set('talks:getTalkTranscript', { _id: 'transcript' });
    queryResults.set('talks:getTalkTranscriptText', { text: 'Old' });
    const { click, type } = renderEditor();

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await click(screen.getByTestId('edit-talk-tab-study'));
    await type(screen.getByTestId('talk-study-field'), 'My study');
    await click(screen.getByTestId('edit-talk-tab-transcript'));
    await type(screen.getByTestId('talk-transcript'), ' text ');
    await click(screen.getByTestId('editor-save'));

    await waitFor(() => {
      expect(updateTalkTranscript).toHaveBeenCalledWith({
        talkId: talk._id,
        text: 'Old text',
      });
    });
    expect(updateTalkAction.mock.invocationCallOrder[0]).toBeLessThan(
      updateTalkFeatureAction.mock.invocationCallOrder[0] ?? 0
    );
    expect(updateTalkFeatureAction.mock.invocationCallOrder[0]).toBeLessThan(
      updateTalkTranscript.mock.invocationCallOrder[0] ?? 0
    );
  });

  it('does not save the transcript after a failed study save', async () => {
    updateTalkFeatureAction.mockResolvedValue({
      errors: { _form: 'Could not save the study' },
      success: false,
    });
    queryResults.set('talks:getTalkTranscript', { _id: 'transcript' });
    queryResults.set('talks:getTalkTranscriptText', { text: 'Old' });
    const { click, type } = renderEditor();

    await click(screen.getByTestId('edit-talk-tab-study'));
    await type(screen.getByTestId('talk-study-field'), 'My study');
    await click(screen.getByTestId('edit-talk-tab-transcript'));
    await type(screen.getByTestId('talk-transcript'), ' text');
    await click(screen.getByTestId('editor-save'));

    expect(await screen.findByTestId('editor-save-failed')).toHaveTextContent(
      'Study not saved'
    );
    expect(updateTalkTranscript).not.toHaveBeenCalled();
  });

  it('names a failed transcript save', async () => {
    updateTalkTranscript.mockRejectedValue(new Error('Could not save'));
    queryResults.set('talks:getTalkTranscript', { _id: 'transcript' });
    queryResults.set('talks:getTalkTranscriptText', { text: 'Old' });
    const { click, type } = renderEditor();

    await click(screen.getByTestId('edit-talk-tab-transcript'));
    await type(screen.getByTestId('talk-transcript'), ' text');
    await click(screen.getByTestId('editor-save'));

    expect(await screen.findByTestId('editor-save-failed')).toHaveTextContent(
      'Transcript not saved'
    );
    expect(screen.getByTestId('editor-save-state')).toHaveTextContent(
      'Unsaved changes'
    );
  });

  it('confirms a talk URL change before saving', async () => {
    saveSucceeds();
    const { click, type } = renderEditor({ status: 'published' });
    const slug = screen.getByRole('textbox', { name: /Slug/u });

    await click(slug);
    await type(slug, '-again');
    await click(screen.getByTestId('editor-save'));

    const dialog = await screen.findByRole('alertdialog', {
      name: 'This will change the talk URL',
    });

    expect(updateTalkAction).not.toHaveBeenCalled();

    await click(within(dialog).getByRole('button', { name: 'Save Anyway' }));

    await waitFor(() => {
      expect(updateTalkAction).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'the-cross-again' }),
        talk._id,
        undefined
      );
    });
  });

  it('keeps a typed summary when a summary draft arrives', async () => {
    const { rerenderEditor, type } = renderEditor();
    const summary = screen.getByTestId('talk-summary-field');

    await type(summary, 'My summary');
    queryResults.set('talks:getTalk', {
      ...talk,
      draftSummary: 'Generated summary.',
    });
    rerenderEditor();

    expect(screen.getByTestId('talk-summary-field')).toHaveValue('My summary');
  });

  it('shows an unsaved archived status and saves it', async () => {
    saveSucceeds();
    const { click } = renderEditor({
      status: 'published',
      statusPrefill: 'archived',
    });

    expect(screen.getByTestId('unsaved-status-notice')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent(
      'Archived'
    );

    await click(screen.getByTestId('editor-save'));

    await waitFor(() => {
      expect(updateTalkAction).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'archived' }),
        talk._id,
        undefined
      );
    });
  });

  it('lists Published as a status only while the talk is published', async () => {
    const { click } = renderEditor();

    await click(screen.getByRole('combobox', { name: 'Status' }));

    expect(
      await screen.findByRole('option', { name: 'Archived' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: 'Published' })
    ).not.toBeInTheDocument();
  });

  it('holds Publish and says why while the details are invalid', async () => {
    const { clear, click } = renderEditor();

    await clear(screen.getByRole('textbox', { name: /Title/u }));
    await click(screen.getByRole('textbox', { name: /Scripture/u }));

    expect(await screen.findByTestId('editor-publish-reason')).toBeVisible();
    expect(screen.getByTestId('editor-publish')).toBeDisabled();
  });

  it('saves unsaved edits before publishing', async () => {
    saveSucceeds();
    publishTalkAction.mockResolvedValue({ data: null, success: true });
    const { click, type } = renderEditor();

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await click(screen.getByTestId('editor-publish'));

    await waitFor(() => {
      expect(publishTalkAction).toHaveBeenCalledWith(talk._id);
    });
    expect(updateTalkAction.mock.invocationCallOrder[0]).toBeLessThan(
      publishTalkAction.mock.invocationCallOrder[0] ?? 0
    );
  });

  it('recovers Publish and shows a plain error when publishing throws', async () => {
    publishTalkAction.mockRejectedValue(new Error('Network down'));
    const { click } = renderEditor();

    await click(screen.getByTestId('editor-publish'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.'
    );
    expect(screen.getByTestId('editor-publish')).not.toHaveAttribute(
      'data-loading'
    );
  });

  it('offers Publish study only on a published talk with a study draft', () => {
    queryResults.set('talkFeatures:getTalkFeature', {
      body: '## Study',
      kind: 'study',
      status: 'draft',
    });
    renderEditor({ status: 'published' });

    expect(screen.getByTestId('editor-publish')).toHaveTextContent(
      'Publish study'
    );
  });
});
