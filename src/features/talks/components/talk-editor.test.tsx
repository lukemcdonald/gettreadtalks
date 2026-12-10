/// <reference types="vitest/globals" />

import type { Talk, TalkWithTopicIds } from '@/features/talks/types';

import { getFunctionName } from 'convex/server';

import { describe, expect, it, render, screen, waitFor, within } from '@/test';

import { TalkEditor } from './talk-editor';

const {
  createTalkTranscriptFetch,
  publishTalkAction,
  queryResults,
  updateTalkAction,
  updateTalkFeatureAction,
  updateTalkTranscript,
} = vi.hoisted(() => ({
  createTalkTranscriptFetch: vi.fn(),
  publishTalkAction: vi.fn(),
  queryResults: new Map<string, unknown>(),
  updateTalkAction: vi.fn(),
  updateTalkFeatureAction: vi.fn(),
  updateTalkTranscript: vi.fn(),
}));

vi.mock('convex/react', () => ({
  useAction: () => vi.fn(),
  useMutation: (mutation: Parameters<typeof getFunctionName>[0]) => {
    const name = getFunctionName(mutation);

    if (name === 'talks:createTalkTranscriptFetch') {
      return createTalkTranscriptFetch;
    }

    return name === 'talks:updateTalkTranscript'
      ? updateTalkTranscript
      : vi.fn();
  },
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

/** Loads the progress queries so the sidebar shows progress rows and next steps. */
function loadPipeline({
  fetch = { status: 'success' },
  study = null,
}: {
  fetch?: Record<string, unknown> | null;
  study?: { hasBody: boolean; status: 'draft' | 'published' } | null;
} = {}) {
  queryResults.set(
    'talks:getTalkTranscript',
    fetch?.status === 'success' ? { text: 'Words' } : null
  );
  queryResults.set('talks:getTalkTranscriptFetch', fetch);
  queryResults.set('talkFeatures:getTalkFeatureProgress', study);
}

function renderEditor({
  detailSuggestions,
  draftStudy,
  draftSummary,
  status = 'backlog',
  statusPrefill,
}: {
  detailSuggestions?: Talk['detailSuggestions'];
  draftStudy?: string;
  draftSummary?: string;
  status?: Talk['status'];
  statusPrefill?: 'archived';
} = {}) {
  const editorTalk = { ...talk, status };

  queryResults.set('talks:getTalk', {
    ...editorTalk,
    detailSuggestions,
    draftStudy,
    draftSummary,
  });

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
    rerenderEditor: (next: Partial<TalkWithTopicIds> = {}) => {
      view.rerender(
        <TalkEditor
          collections={[]}
          speakers={[]}
          statusPrefill={statusPrefill}
          talk={{ ...editorTalk, ...next }}
          topics={[]}
        />
      );
    },
  };
}

async function selectStatus(
  click: (element: Element) => Promise<void>,
  name: string
) {
  await click(screen.getByRole('combobox', { name: 'Status' }));
  await click(await screen.findByRole('option', { name }));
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
    createTalkTranscriptFetch.mockReset();
    createTalkTranscriptFetch.mockResolvedValue(null);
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

  it('lists every status, Published included, on an unpublished talk', async () => {
    const { click } = renderEditor();

    await click(screen.getByRole('combobox', { name: 'Status' }));

    await screen.findByRole('option', { name: 'Published' });

    expect(
      screen.getAllByRole('option').map((option) => option.textContent)
    ).toEqual(['Backlog', 'Approved', 'Published', 'Archived']);
  });

  it('shows the save state in the sidebar and no status badge in the header', async () => {
    const { type } = renderEditor();
    const header = screen.getByRole('banner');

    expect(within(header).queryByText('Draft')).toBeNull();
    expect(within(header).queryByTestId('editor-save-state')).toBeNull();
    expect(screen.getByTestId('editor-save-state')).toHaveTextContent('Saved');

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');

    expect(screen.getByTestId('editor-save-state')).toHaveTextContent(
      'Unsaved changes'
    );
  });

  it('publishes under the saved status, then reads Save once published', async () => {
    saveSucceeds();
    publishTalkAction.mockResolvedValue({ data: null, success: true });
    const { click, rerenderEditor, type } = renderEditor();

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await selectStatus(click, 'Published');

    expect(screen.getByTestId('editor-save')).toHaveTextContent('Publish');

    await click(screen.getByTestId('editor-save'));

    await waitFor(() => {
      expect(publishTalkAction).toHaveBeenCalledWith(talk._id);
    });
    expect(updateTalkAction).toHaveBeenCalledWith(
      expect.objectContaining({ scripture: 'John 3', status: 'backlog' }),
      talk._id,
      undefined
    );
    expect(updateTalkAction.mock.invocationCallOrder[0]).toBeLessThan(
      publishTalkAction.mock.invocationCallOrder[0] ?? 0
    );

    // The server refresh after publishing brings the published talk back.
    rerenderEditor({ scripture: 'John 3', status: 'published' });

    await waitFor(() => {
      expect(screen.getByTestId('editor-save')).toHaveTextContent('Save');
    });
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent(
      'Published'
    );
    expect(screen.getByTestId('editor-save-state')).toHaveTextContent('Saved');
  });

  it('publishes a talk with no stored status without saving it as Published', async () => {
    saveSucceeds();
    publishTalkAction.mockResolvedValue({
      data: { talkId: talk._id },
      success: true,
    });
    // A legacy talk saved before status existed.
    const { click } = renderEditor({ status: null as never });

    await selectStatus(click, 'Published');
    await click(screen.getByTestId('editor-save'));

    await waitFor(() => {
      expect(publishTalkAction).toHaveBeenCalledWith(talk._id);
    });
    expect(updateTalkAction).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'backlog' }),
      talk._id,
      undefined
    );
  });

  it('keeps the chosen status unsaved when publishing fails', async () => {
    saveSucceeds();
    publishTalkAction.mockResolvedValue({
      errors: { _form: 'Add a speaker before publishing.' },
      success: false,
    });
    const { click } = renderEditor();

    await selectStatus(click, 'Published');
    await click(screen.getByTestId('editor-save'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Add a speaker before publishing.'
    );
    expect(screen.getByTestId('editor-save-state')).toHaveTextContent(
      'Unsaved changes'
    );
    expect(screen.getByTestId('editor-save')).toHaveTextContent('Publish');
  });

  it('holds Publish and says why under the button while the details are invalid', async () => {
    const { clear, click } = renderEditor();

    await clear(screen.getByRole('textbox', { name: /Title/u }));
    await click(screen.getByRole('textbox', { name: /Scripture/u }));
    await selectStatus(click, 'Published');

    expect(screen.getByTestId('editor-save')).toHaveTextContent('Publish');
    expect(screen.getByTestId('editor-save')).toBeDisabled();
    expect(screen.getByTestId('editor-publish-reason')).toHaveTextContent(
      'Fix the highlighted details to publish.'
    );
  });

  it('unpublishes with the chosen status and no confirm', async () => {
    saveSucceeds();
    const { click } = renderEditor({ status: 'published' });

    await selectStatus(click, 'Backlog');

    expect(screen.getByTestId('editor-save')).toHaveTextContent('Unpublish');

    await click(screen.getByTestId('editor-save'));

    await waitFor(() => {
      expect(updateTalkAction).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'backlog' }),
        talk._id,
        undefined
      );
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(publishTalkAction).not.toHaveBeenCalled();
  });

  it('still confirms a URL change when unpublishing', async () => {
    saveSucceeds();
    const { click, type } = renderEditor({ status: 'published' });

    const slug = screen.getByRole('textbox', { name: /Slug/u });

    await click(slug);
    await type(slug, '-again');
    await selectStatus(click, 'Backlog');
    await click(screen.getByTestId('editor-save'));

    expect(
      await screen.findByRole('alertdialog', {
        name: 'This will change the talk URL',
      })
    ).toBeInTheDocument();
    expect(updateTalkAction).not.toHaveBeenCalled();
  });

  it('reads Save for an edit to a published talk', async () => {
    const { type } = renderEditor({ status: 'published' });

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');

    expect(screen.getByTestId('editor-save')).toHaveTextContent('Save');
  });

  it('recovers Publish and shows a plain error under the button when publishing throws', async () => {
    publishTalkAction.mockRejectedValue(new Error('Network down'));
    const { click } = renderEditor();

    await selectStatus(click, 'Published');
    await click(screen.getByTestId('editor-save'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.'
    );
    expect(screen.getByTestId('editor-save')).not.toHaveAttribute(
      'data-loading'
    );
  });

  it('offers Publish study under Save on a published talk with a reviewed study draft', async () => {
    publishTalkAction.mockResolvedValue({ data: null, success: true });
    queryResults.set('talkFeatures:getTalkFeature', {
      body: '## Study',
      kind: 'study',
      manuallyEditedAt: 1,
      status: 'draft',
    });
    loadPipeline({ study: { hasBody: true, status: 'draft' } });
    const { click } = renderEditor({ status: 'published' });

    expect(screen.getByTestId('editor-save')).toHaveTextContent('Save');

    await click(screen.getByTestId('talk-pipeline-action'));

    expect(screen.getByTestId('talk-pipeline-action')).toHaveTextContent(
      'Publish study'
    );
    await waitFor(() => {
      expect(publishTalkAction).toHaveBeenCalledWith(talk._id);
    });
  });

  it('reads Off for a missing summary service and keeps Generate to retry', () => {
    loadPipeline();
    renderEditor({ draftSummary: 'Summary service is not configured.' });

    expect(screen.getByTestId('talk-pipeline-summary')).toHaveTextContent(
      'SummaryOff'
    );
    expect(
      screen.getByRole('button', { name: 'Why is Summary off?' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByTestId('talk-pipeline-action')).toBeNull();
    expect(screen.getByTestId('generate-summary')).toBeEnabled();
  });

  it('retries a failed transcript fetch from the next step', async () => {
    loadPipeline({
      fetch: {
        errorCode: 'UPSTREAM_ERROR',
        message: 'Transcript service returned an error.',
        status: 'failed',
      },
    });
    const { click } = renderEditor();
    const retry = screen.getByTestId('talk-pipeline-action');

    expect(retry).toHaveTextContent('Retry');

    await click(retry);

    expect(createTalkTranscriptFetch).toHaveBeenCalledWith({
      confirmRefetch: false,
      talkId: talk._id,
    });
  });

  it('shows a failed study reason under the main button', () => {
    loadPipeline();
    renderEditor({ draftStudy: 'Study service returned an error.' });

    expect(screen.getByTestId('talk-pipeline-study')).toHaveTextContent(
      'StudyFailed'
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Study service returned an error.'
    );
    expect(screen.queryByTestId('talk-pipeline-action')).toBeNull();
  });

  it('flags the mobile bar and opens Confirm cost in its drawer', async () => {
    loadPipeline({
      fetch: {
        errorCode: 'NEEDS_CONFIRMATION',
        message: 'No captions.',
        status: 'failed',
      },
    });
    const { click } = renderEditor();
    const trigger = screen.getByTestId('editor-bar-trigger');

    expect(trigger).toHaveAccessibleName(
      'Show status and progress. Needs attention'
    );

    await click(trigger);

    const drawer = await screen.findByRole('dialog');
    const confirm = within(drawer).getByTestId('talk-pipeline-action');

    expect(document.querySelectorAll('#status')).toHaveLength(1);

    expect(confirm).toHaveTextContent('Confirm cost');

    await click(confirm);

    expect(createTalkTranscriptFetch).toHaveBeenCalledWith({
      confirmCost: true,
      confirmRefetch: false,
      talkId: talk._id,
    });
  });

  it('shows no attention on the mobile bar when nothing waits', () => {
    loadPipeline();
    renderEditor();

    expect(screen.getByTestId('editor-bar-trigger')).toHaveAccessibleName(
      'Show status and progress'
    );
    expect(screen.queryByTestId('editor-bar-attention')).toBeNull();
  });

  it('publishes from the mobile bar without opening the drawer', async () => {
    saveSucceeds();
    publishTalkAction.mockResolvedValue({ data: null, success: true });
    const { click } = renderEditor();

    await selectStatus(click, 'Published');

    expect(screen.getByTestId('editor-bar-action')).toHaveTextContent(
      'Publish'
    );

    await click(screen.getByTestId('editor-bar-action'));

    await waitFor(() => {
      expect(publishTalkAction).toHaveBeenCalledWith(talk._id);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes the drawer when Review switches tabs', async () => {
    loadPipeline({ study: { hasBody: true, status: 'draft' } });
    const { click } = renderEditor();

    await click(screen.getByTestId('editor-bar-trigger'));

    const drawer = await screen.findByRole('dialog');

    await click(within(drawer).getByTestId('talk-pipeline-action'));

    expect(screen.getByTestId('edit-talk-tab-study')).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});
