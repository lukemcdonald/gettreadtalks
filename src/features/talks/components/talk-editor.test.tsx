/// <reference types="vitest/globals" />

import type { Talk, TalkWithTopicIds } from '@/features/talks/types';

import { getFunctionName } from 'convex/server';

import { toastManager } from '@/components/ui/primitives/toast';
import { describe, expect, it, render, screen, waitFor, within } from '@/test';

import { TalkEditor } from './talk-editor';

const {
  createTalkTranscriptFetch,
  generateStudy,
  publishTalkAction,
  queryResults,
  unpublishTalkAction,
  updateTalkAction,
  updateTalkFeatureAction,
  updateTalkTranscript,
} = vi.hoisted(() => ({
  createTalkTranscriptFetch: vi.fn(),
  generateStudy: vi.fn(),
  publishTalkAction: vi.fn(),
  queryResults: new Map<string, unknown>(),
  unpublishTalkAction: vi.fn(),
  updateTalkAction: vi.fn(),
  updateTalkFeatureAction: vi.fn(),
  updateTalkTranscript: vi.fn(),
}));

vi.mock('convex/react', () => ({
  useAction: (action: Parameters<typeof getFunctionName>[0]) =>
    getFunctionName(action) === 'talkFeatures:generateStudy'
      ? generateStudy
      : vi.fn(),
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

vi.mock('@/features/talks/actions/destroy-talk', () => ({
  destroyTalkAction: vi.fn(),
}));

vi.mock('@/features/talks/actions/publish-talk', () => ({
  publishTalkAction,
}));

vi.mock('@/features/talks/actions/unpublish-talk', () => ({
  unpublishTalkAction,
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
  status: 'draft',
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
  status = 'draft',
  ...overrides
}: {
  detailSuggestions?: Talk['detailSuggestions'];
  draftStudy?: string;
  draftSummary?: string;
  speakerId?: Talk['speakerId'];
  status?: Talk['status'];
} = {}) {
  const editorTalk = { ...talk, ...overrides, status };

  queryResults.set('talks:getTalk', {
    ...editorTalk,
    detailSuggestions,
    draftStudy,
    draftSummary,
  });

  const view = render(
    <TalkEditor collections={[]} speakers={[]} talk={editorTalk} topics={[]} />
  );

  return {
    ...view,
    rerenderEditor: (next: Partial<TalkWithTopicIds> = {}) => {
      view.rerender(
        <TalkEditor
          collections={[]}
          speakers={[]}
          talk={{ ...editorTalk, ...next }}
          topics={[]}
        />
      );
    },
  };
}

function mainButton() {
  return screen.getByTestId('editor-save');
}

function sidebar() {
  return screen.getByTestId('editor-sidebar');
}

async function openMenu(
  click: (element: Element) => Promise<void>,
  container: HTMLElement = sidebar()
) {
  await click(
    within(container).getAllByRole('button', {
      name: 'More actions',
    })[0] as Element
  );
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

function setStudy(feature: { body: string; status: 'draft' | 'published' }) {
  queryResults.set('talkFeatures:getTalkFeature', {
    ...feature,
    kind: 'study',
  });
}

describe('TalkEditor', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/manage/talks/talks:the-cross');
    queryResults.clear();
    createTalkTranscriptFetch.mockReset();
    createTalkTranscriptFetch.mockResolvedValue(null);
    generateStudy.mockReset();
    generateStudy.mockResolvedValue({ generatedAt: 1, status: 'success' });
    publishTalkAction.mockReset();
    unpublishTalkAction.mockReset();
    unpublishTalkAction.mockResolvedValue({ data: null, success: true });
    updateTalkAction.mockReset();
    updateTalkFeatureAction.mockReset();
    updateTalkTranscript.mockReset();
    vi.spyOn(toastManager, 'add');
  });

  it('fills suggested details as unsaved edits and explains a disabled Suggest details', async () => {
    const { click } = renderEditor({
      detailSuggestions: {
        scripture: 'Romans 8',
        status: 'ready',
        title: 'No Condemnation',
      },
    });

    await openMenu(click);

    const suggest = screen.getByRole('menuitem', { name: /^Suggest details/u });

    expect(suggest).toHaveAttribute('data-disabled');
    expect(suggest).toHaveTextContent('Suggest details needs a transcript.');

    await click(screen.getByRole('button', { name: 'Use suggested title' }));
    await click(
      screen.getByRole('button', { name: 'Use suggested scripture' })
    );

    expect(screen.getByLabelText(/^Title/u)).toHaveValue('No Condemnation');
    expect(screen.getByRole('textbox', { name: /Scripture/u })).toHaveValue(
      'Romans 8'
    );
    expect(mainButton()).toHaveAttribute('data-save-state', 'dirty');
    expect(updateTalkAction).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', { name: 'Use suggested title' })
    ).toBeNull();
  });

  it('saves a published talk once, shows Saved and returns to idle', async () => {
    saveSucceeds();
    const { click, type } = renderEditor({ status: 'published' });

    await type(screen.getByTestId('talk-summary-field'), 'A new summary');

    expect(mainButton()).toHaveTextContent('Save');
    expect(mainButton()).toHaveAttribute('data-save-state', 'dirty');

    await click(mainButton());

    await waitFor(() => {
      expect(mainButton()).toHaveAttribute('data-save-state', 'saved');
    });
    expect(screen.getByTestId('edit-talk-tab-content')).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(updateTalkAction).toHaveBeenCalledTimes(1);
    expect(updateTalkFeatureAction).not.toHaveBeenCalled();
    expect(toastManager.add).toHaveBeenCalledWith({
      title: 'Saved',
      type: 'success',
    });
  });

  it('keeps the edits and shows a plain error when Save fails', async () => {
    updateTalkAction.mockResolvedValue({
      errors: { _form: 'Could not save the talk' },
      success: false,
    });
    const { click, type } = renderEditor({ status: 'published' });

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await click(mainButton());

    expect(
      await screen.findByText('Could not save the talk')
    ).toBeInTheDocument();
    expect(mainButton()).toHaveAttribute('data-save-state', 'dirty');
    expect(toastManager.add).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Saved' })
    );
  });

  it('keeps study edits across tabs and saves the study once', async () => {
    saveSucceeds();
    const { click, type } = renderEditor({ status: 'published' });

    await click(screen.getByTestId('edit-talk-tab-study'));
    await type(screen.getByTestId('talk-study-field'), 'My study');
    await click(screen.getByTestId('edit-talk-tab-content'));
    await click(screen.getByTestId('edit-talk-tab-study'));

    expect(screen.getByTestId('talk-study-field')).toHaveValue('My study');

    await click(mainButton());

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
    const { click, type } = renderEditor({ status: 'published' });

    await click(screen.getByTestId('edit-talk-tab-study'));
    await type(screen.getByTestId('talk-study-field'), 'My study');
    await click(screen.getByTestId('edit-talk-tab-content'));
    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await click(mainButton());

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
    const { click, type } = renderEditor({ status: 'published' });

    await click(screen.getByTestId('edit-talk-tab-study'));
    await type(screen.getByTestId('talk-study-field'), 'My study');
    await click(screen.getByTestId('edit-talk-tab-content'));
    await click(mainButton());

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
    const { click, type } = renderEditor({ status: 'published' });

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await click(screen.getByTestId('edit-talk-tab-study'));
    await type(screen.getByTestId('talk-study-field'), 'My study');
    await click(screen.getByTestId('edit-talk-tab-transcript'));
    await type(screen.getByTestId('talk-transcript'), ' text ');
    await click(mainButton());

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
    const { click, type } = renderEditor({ status: 'published' });

    await click(screen.getByTestId('edit-talk-tab-study'));
    await type(screen.getByTestId('talk-study-field'), 'My study');
    await click(screen.getByTestId('edit-talk-tab-transcript'));
    await type(screen.getByTestId('talk-transcript'), ' text');
    await click(mainButton());

    expect(await screen.findByTestId('editor-save-failed')).toHaveTextContent(
      'Study not saved'
    );
    expect(updateTalkTranscript).not.toHaveBeenCalled();
  });

  it('names a failed transcript save', async () => {
    updateTalkTranscript.mockRejectedValue(new Error('Could not save'));
    queryResults.set('talks:getTalkTranscript', { _id: 'transcript' });
    queryResults.set('talks:getTalkTranscriptText', { text: 'Old' });
    const { click, type } = renderEditor({ status: 'published' });

    await click(screen.getByTestId('edit-talk-tab-transcript'));
    await type(screen.getByTestId('talk-transcript'), ' text');
    await click(mainButton());

    expect(await screen.findByTestId('editor-save-failed')).toHaveTextContent(
      'Transcript not saved'
    );
    expect(mainButton()).toHaveAttribute('data-save-state', 'dirty');
  });

  it('confirms a talk URL change before saving', async () => {
    saveSucceeds();
    const { click, type } = renderEditor({ status: 'published' });
    const slug = screen.getByRole('textbox', { name: /Slug/u });

    await click(slug);
    await type(slug, '-again');
    await click(mainButton());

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

  it('shows a Draft badge beside the title and no Status select or Saved line', () => {
    renderEditor();
    const header = screen.getByRole('banner');

    expect(within(header).getByText('Draft')).toBeVisible();
    expect(screen.queryByRole('combobox', { name: 'Status' })).toBeNull();
    expect(screen.queryByTestId('editor-save-state')).toBeNull();
  });

  it('saves a draft from the menu without publishing it', async () => {
    saveSucceeds();
    const { click, type } = renderEditor();

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await openMenu(click);
    await click(screen.getByRole('menuitem', { name: 'Save draft' }));

    await waitFor(() => {
      expect(updateTalkAction).toHaveBeenCalledTimes(1);
    });
    expect(publishTalkAction).not.toHaveBeenCalled();
  });

  it('saves a draft, then publishes it and reads Save once published', async () => {
    saveSucceeds();
    publishTalkAction.mockResolvedValue({ data: null, success: true });
    loadPipeline({ study: { hasBody: true, status: 'draft' } });
    const { click, rerenderEditor, type } = renderEditor();

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');

    expect(mainButton()).toHaveTextContent('Publish');

    await openMenu(click);

    expect(
      screen.queryByRole('menuitem', { name: 'Unpublish' })
    ).not.toBeInTheDocument();

    await click(mainButton());

    await waitFor(() => {
      expect(publishTalkAction).toHaveBeenCalledWith(talk._id);
    });
    expect(updateTalkAction).toHaveBeenCalledWith(
      expect.not.objectContaining({ status: expect.anything() }),
      talk._id,
      undefined
    );
    expect(updateTalkAction.mock.invocationCallOrder[0]).toBeLessThan(
      publishTalkAction.mock.invocationCallOrder[0] ?? 0
    );
    expect(updateTalkFeatureAction).not.toHaveBeenCalled();

    // The server refresh after publishing brings the published talk back.
    rerenderEditor({ scripture: 'John 3', status: 'published' });

    await waitFor(() => {
      expect(mainButton()).toHaveTextContent('Save');
    });
    expect(
      within(screen.getByRole('banner')).getByText('Published')
    ).toBeVisible();
    expect(mainButton()).toHaveAttribute('data-save-state', 'saved');
  });

  it('sends a past publish date on a draft before publishing', async () => {
    saveSucceeds();
    publishTalkAction.mockResolvedValue({ data: null, success: true });
    const { click, type } = renderEditor();

    await type(screen.getByLabelText(/Publish date/u), '2020-01-15');
    await click(mainButton());

    await waitFor(() => {
      expect(publishTalkAction).toHaveBeenCalledWith(talk._id);
    });
    expect(updateTalkAction).toHaveBeenCalledWith(
      expect.objectContaining({ publishedAt: '2020-01-15' }),
      talk._id,
      undefined
    );
  });

  it('shows the kept publish date on an unpublished talk', () => {
    queryResults.clear();
    render(
      <TalkEditor
        collections={[]}
        speakers={[]}
        talk={{ ...talk, publishedAt: Date.parse('2024-03-01T00:00:00.000Z') }}
        topics={[]}
      />
    );

    expect(screen.getByLabelText(/Publish date/u)).toHaveValue('2024-03-01');
  });

  it('shows the error and keeps Publish when publishing fails', async () => {
    publishTalkAction.mockResolvedValue({
      errors: { _form: 'Add a speaker before publishing.' },
      success: false,
    });
    const { click } = renderEditor();

    await click(mainButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Add a speaker before publishing.'
    );
    expect(mainButton()).toHaveTextContent('Publish');
  });

  it('keeps a draft with no speaker unpublished, flags Speaker and focuses it', async () => {
    saveSucceeds();
    const { click } = renderEditor({ speakerId: undefined });

    await click(mainButton());

    expect(publishTalkAction).not.toHaveBeenCalled();
    expect(mainButton()).toHaveTextContent('Publish');
    expect(
      await screen.findByText('Speaker is required to publish')
    ).toBeVisible();
    expect(screen.getByRole('combobox', { name: /Speaker/u })).toHaveFocus();
  });

  it('unpublishes first, then saves unsaved edits as a draft', async () => {
    saveSucceeds();
    const { click, type } = renderEditor({ status: 'published' });

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await openMenu(click);
    await click(screen.getByRole('menuitem', { name: 'Unpublish' }));

    await waitFor(() => {
      expect(updateTalkAction).toHaveBeenCalledTimes(1);
    });
    expect(unpublishTalkAction).toHaveBeenCalledWith(talk._id);
    expect(unpublishTalkAction.mock.invocationCallOrder[0]).toBeLessThan(
      updateTalkAction.mock.invocationCallOrder[0] ?? 0
    );
    expect(updateTalkAction).toHaveBeenCalledWith(
      expect.not.objectContaining({ status: expect.anything() }),
      talk._id,
      undefined
    );
    expect(publishTalkAction).not.toHaveBeenCalled();
  });

  it('unpublishes while the details are invalid and keeps the edits unsaved', async () => {
    const { clear, click } = renderEditor({ status: 'published' });

    await clear(screen.getByRole('textbox', { name: /Media URL/u }));
    await click(screen.getByRole('textbox', { name: /Scripture/u }));
    await openMenu(click);
    await click(screen.getByRole('menuitem', { name: 'Unpublish' }));

    await waitFor(() => {
      expect(unpublishTalkAction).toHaveBeenCalledWith(talk._id);
    });
    expect(updateTalkAction).not.toHaveBeenCalled();
    expect(mainButton()).toHaveAttribute('data-save-state', 'dirty');
  });

  it('recovers Publish and shows a plain error under the button when publishing throws', async () => {
    publishTalkAction.mockRejectedValue(new Error('Network down'));
    const { click } = renderEditor();

    await click(mainButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.'
    );
    expect(mainButton()).not.toHaveAttribute('data-loading');
  });

  it('asks to review the draft study of a published talk on the Study tab', async () => {
    setStudy({ body: '## Study', status: 'draft' });
    loadPipeline({ study: { hasBody: true, status: 'draft' } });
    const { click } = renderEditor({ status: 'published' });

    const review = screen.getByTestId('talk-pipeline-action');

    expect(review).toHaveTextContent('Review');

    await click(review);

    expect(screen.getByTestId('edit-talk-tab-study')).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('opens a tab from its progress row', async () => {
    loadPipeline();
    const { click } = renderEditor();

    await click(
      within(screen.getByTestId('talk-pipeline-study')).getByRole('button', {
        name: /Study/u,
      })
    );

    expect(screen.getByTestId('edit-talk-tab-study')).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('moves the transcript fetch to the sidebar on the Transcript tab', async () => {
    loadPipeline();
    const { click } = renderEditor();

    await click(screen.getByTestId('edit-talk-tab-transcript'));

    expect(
      within(sidebar()).getByText(
        'Only used to generate the summary and study.'
      )
    ).toBeVisible();
    expect(within(sidebar()).getByText('Private')).toBeVisible();
    expect(
      within(sidebar()).getByRole('button', { name: 'Fetch again' })
    ).toBeVisible();
    expect(
      within(screen.getByTestId('edit-talk-transcript-panel')).queryByRole(
        'button',
        { name: 'Fetch again' }
      )
    ).toBeNull();
  });

  it('publishes the study on its own with its edited body', async () => {
    saveSucceeds();
    setStudy({ body: '## Study', status: 'draft' });
    const { click, rerenderEditor, type } = renderEditor();

    await click(screen.getByTestId('edit-talk-tab-study'));
    await click(screen.getByRole('button', { name: 'Write' }));
    await type(screen.getByTestId('talk-study-field'), ' more');
    await click(screen.getByTestId('study-publish'));

    await waitFor(() => {
      expect(updateTalkFeatureAction).toHaveBeenCalledTimes(1);
    });
    expect(updateTalkFeatureAction).toHaveBeenCalledWith(
      { body: '## Study more', status: 'published' },
      talk._id
    );
    expect(publishTalkAction).not.toHaveBeenCalled();
    expect(updateTalkAction).not.toHaveBeenCalled();

    setStudy({ body: '## Study more', status: 'published' });
    rerenderEditor();

    expect(screen.getByTestId('study-live-note')).toHaveTextContent(
      'Goes live when the talk is published.'
    );
    expect(mainButton()).toHaveTextContent('Publish');
  });

  it('keeps a just-published study published on the next Save', async () => {
    saveSucceeds();
    setStudy({ body: '## Study', status: 'draft' });
    const { click, type } = renderEditor({ status: 'published' });

    await click(screen.getByTestId('edit-talk-tab-study'));
    await click(screen.getByTestId('study-publish'));

    await waitFor(() => {
      expect(updateTalkFeatureAction).toHaveBeenCalledTimes(1);
    });

    await click(screen.getByRole('button', { name: 'Write' }));
    await type(screen.getByTestId('talk-study-field'), ' more');
    await click(mainButton());

    await waitFor(() => {
      expect(updateTalkFeatureAction).toHaveBeenCalledTimes(2);
    });
    expect(updateTalkFeatureAction).toHaveBeenLastCalledWith(
      { body: '## Study more', status: 'published' },
      talk._id
    );
  });

  it('shows the Suggest details outcome under the actions', () => {
    renderEditor();

    expect(screen.getByTestId('suggest-details-status')).toHaveTextContent(
      'Suggest details needs a transcript.'
    );
  });

  it('unpublishes the study of a published talk', async () => {
    saveSucceeds();
    setStudy({ body: '## Study', status: 'published' });
    const { click, rerenderEditor } = renderEditor({ status: 'published' });

    await click(screen.getByTestId('edit-talk-tab-study'));

    expect(screen.getByTestId('study-live-note')).toHaveTextContent(
      'Live on the talk page.'
    );

    await click(screen.getByTestId('study-publish'));

    await waitFor(() => {
      expect(updateTalkFeatureAction).toHaveBeenCalledWith(
        { body: '## Study', status: 'draft' },
        talk._id
      );
    });

    setStudy({ body: '## Study', status: 'draft' });
    rerenderEditor();

    expect(screen.getByTestId('study-live-note')).toHaveTextContent(
      'Not shown on the site.'
    );
  });

  it('holds Publish study while the study is empty', async () => {
    const { click } = renderEditor();

    await click(screen.getByTestId('edit-talk-tab-study'));

    expect(screen.getByTestId('study-publish')).toBeDisabled();
  });

  it('generates the study again after confirming', async () => {
    setStudy({ body: '## Study', status: 'draft' });
    queryResults.set('talks:getTalk', {
      ...talk,
      mediaUrl: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
    });
    const { click } = render(
      <TalkEditor
        collections={[]}
        hasTranscript
        speakers={[]}
        talk={{
          ...talk,
          mediaUrl: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
        }}
        topics={[]}
      />
    );

    await click(screen.getByTestId('edit-talk-tab-study'));
    await openMenu(
      click,
      within(sidebar()).getByRole('region', { name: 'Study' })
    );
    await click(screen.getByRole('menuitem', { name: /Generate again/u }));

    expect(generateStudy).not.toHaveBeenCalled();

    const dialog = await screen.findByRole('alertdialog', {
      name: 'Generate the study again?',
    });

    await click(within(dialog).getByRole('button', { name: 'Generate again' }));

    await waitFor(() => {
      expect(generateStudy).toHaveBeenCalledWith({ talkId: talk._id });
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
