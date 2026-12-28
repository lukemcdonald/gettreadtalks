import type { FetchRepeatTalk } from '@/features/talks/components/repeat-talk-warning';
import type { TalkEditorLive } from '@/features/talks/components/use-talk-editor';
import type { Talk, TalkWithTopicIds } from '@/features/talks/types';
import type { ActionResult } from '@/lib/forms/types';

import { waitFor } from '@testing-library/react';

import { render, screen, within } from '@/test';

import { TalkEditor } from './talk-editor';
import { TalkTranscriptEditor } from './talk-transcript-editor';

const speakerId = 'speakers:example' as Talk['speakerId'];
const SPEAKERS = [
  {
    _id: speakerId as NonNullable<Talk['speakerId']>,
    firstName: 'John',
    lastName: 'Owen',
    slug: 'john-owen',
  },
];
const YOUTUBE_URL = 'https://www.youtube.com/watch?v=0SVTl4Xa5fY';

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

const SAVED = { data: { talkId: talk._id }, success: true } as const;
const DONE = { data: null, success: true } as const;

type Result<TData> = Promise<ActionResult<TData>>;

interface Responses {
  publishTalkAction?: () => Result<null>;
  unpublishTalkAction?: () => Result<null>;
  updateTalkAction?: () => Result<{ talkId: string }>;
  updateTalkFeatureAction?: () => Result<{ talkId: Talk['_id'] }>;
  updateTranscript?: () => Promise<unknown>;
}

interface LiveData {
  fetch?: Record<string, unknown> | null;
  study?: { body: string } | null;
  studyProgress?: { hasBody: boolean } | null;
  transcript?: { _id: string } | null;
  transcriptText?: { text: string } | null;
}

interface TalkOverrides {
  detailSuggestions?: Talk['detailSuggestions'];
  draftStudy?: string;
  mediaUrl?: string;
  publishedAt?: number;
  scripture?: string;
  speakerId?: Talk['speakerId'];
  status?: Talk['status'];
  summaryFlags?: string[];
  title?: string;
}

function loadedPipeline({
  fetch = { status: 'success' },
  studyProgress = null,
}: Pick<LiveData, 'fetch' | 'studyProgress'> = {}): LiveData {
  return {
    fetch,
    studyProgress,
    transcript: fetch?.status === 'success' ? { _id: 'transcript' } : null,
  };
}

function renderEditor({
  fetchRepeatTalk = () => Promise.resolve(null),
  live: liveData = {},
  responses = {},
  speakers = [],
  ...overrides
}: TalkOverrides & {
  fetchRepeatTalk?: FetchRepeatTalk;
  live?: LiveData;
  responses?: Responses;
  speakers?: typeof SPEAKERS;
} = {}) {
  const calls: unknown[][] = [];

  function record<TArgs extends unknown[], TResult>(
    name: string,
    respond: () => Promise<TResult>
  ) {
    return async (...args: TArgs) => {
      calls.push([name, ...args]);
      return await respond();
    };
  }

  const actions = {
    destroyTalkAction: record('destroyTalkAction', () => Promise.resolve(DONE)),
    publishTalkAction: record(
      'publishTalkAction',
      responses.publishTalkAction ?? (() => Promise.resolve(DONE))
    ),
    unpublishTalkAction: record(
      'unpublishTalkAction',
      responses.unpublishTalkAction ?? (() => Promise.resolve(DONE))
    ),
    updateTalkAction: record(
      'updateTalkAction',
      responses.updateTalkAction ?? (() => Promise.resolve(SAVED))
    ),
    updateTalkFeatureAction: record(
      'updateTalkFeatureAction',
      responses.updateTalkFeatureAction ?? (() => Promise.resolve(SAVED))
    ),
  };

  function buildLive(editorTalk: TalkWithTopicIds & TalkOverrides) {
    const { fetch } = liveData;

    return {
      generation: {
        cancel: record('cancelGeneration', () => Promise.resolve(null)),
        cancelError: null,
        isPending: false,
        start: record('startGeneration', () => Promise.resolve(null)),
        startError: null,
      },
      study:
        liveData.study === undefined
          ? undefined
          : liveData.study && { ...liveData.study, kind: 'study' },
      studyProgress: liveData.studyProgress,
      talk: editorTalk,
      transcript: liveData.transcript,
      transcriptFetch: {
        canFetch: fetch?.status !== 'pending',
        confirmCost: record('confirmCost', () => Promise.resolve(null)),
        error: null,
        fetch,
        isLoaded: fetch !== undefined,
        startFetch: record('startFetch', () => Promise.resolve(null)),
        startRefetch: record('startRefetch', () => Promise.resolve(null)),
      },
      updateTranscript: {
        error: null,
        save: record(
          'updateTranscript',
          responses.updateTranscript ?? (() => Promise.resolve(null))
        ),
      },
    } as unknown as TalkEditorLive;
  }

  function renderTalk(editorTalk: TalkWithTopicIds & TalkOverrides) {
    return (
      <TalkEditor
        {...actions}
        collections={[]}
        fetchRepeatTalk={fetchRepeatTalk}
        live={buildLive(editorTalk)}
        renderTranscriptEditor={(draft) => (
          <TalkTranscriptEditor
            {...draft}
            transcript={liveData.transcriptText}
          />
        )}
        speakers={speakers}
        talk={editorTalk}
        topics={[]}
        transcriptFetchControls={<button type="button">Fetch again</button>}
      />
    );
  }

  const editorTalk = { ...talk, status: 'draft' as const, ...overrides };
  const view = render(renderTalk(editorTalk), {
    pathname: '/manage/talks/talks:the-cross',
  });

  return {
    ...view,
    calls,
    names: () => calls.map(([name]) => name),
    rerenderEditor: (next: TalkOverrides = {}) => {
      view.rerender(renderTalk({ ...editorTalk, ...next }));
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

async function waitForSaved() {
  await waitFor(() => {
    expect(mainButton()).toHaveAttribute('data-save-state', 'saved');
  });
}

const failsWith = (message: string) => () =>
  Promise.resolve({ errors: { _form: message }, success: false } as const);

describe('TalkEditor', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/manage/talks/talks:the-cross');
  });

  it('saves a published talk once, shows Saved and returns to idle', async () => {
    const { calls, click, type } = renderEditor({ status: 'published' });

    await type(screen.getByTestId('talk-summary-field'), 'A new summary');

    expect(mainButton()).toHaveTextContent('Save');
    expect(mainButton()).toHaveAttribute('data-save-state', 'dirty');

    await click(mainButton());

    expect(await screen.findByRole('dialog', { name: 'Saved' })).toBeVisible();
    await waitForSaved();
    expect(screen.getByTestId('edit-talk-tab-content')).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(calls).toEqual([
      [
        'updateTalkAction',
        expect.objectContaining({ mediaUrl: talk.mediaUrl, title: talk.title }),
        talk._id,
        'A new summary',
      ],
    ]);
  });

  it('checks for repeats of its video other than the talk itself', async () => {
    const checks: unknown[] = [];
    renderEditor({
      fetchRepeatTalk: (args) => {
        checks.push(args);
        return Promise.resolve(null);
      },
    });

    await waitFor(() => {
      expect(checks).toEqual([{ mediaUrl: talk.mediaUrl, talkId: talk._id }]);
    });
  });

  it('asks before leaving with unsaved changes', async () => {
    const { click, router, type } = renderEditor({ status: 'published' });

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await click(screen.getByRole('link', { name: 'Talks' }));

    const dialog = await screen.findByRole('alertdialog', {
      name: 'Leave with unsaved changes?',
    });

    expect(router.push).not.toHaveBeenCalled();

    await click(within(dialog).getByRole('button', { name: 'Leave' }));

    expect(router.push).toHaveBeenCalledWith('/manage/talks');
  });

  it('keeps study edits across tabs and saves the study once', async () => {
    const { calls, click, type } = renderEditor({ status: 'published' });

    await click(screen.getByTestId('edit-talk-tab-study'));
    await type(screen.getByTestId('talk-study-field'), 'My study');
    await click(screen.getByTestId('edit-talk-tab-content'));
    await click(screen.getByTestId('edit-talk-tab-study'));

    expect(screen.getByTestId('talk-study-field')).toHaveValue('My study');

    await click(mainButton());

    await waitForSaved();
    expect(calls).toEqual([
      [
        'updateTalkFeatureAction',
        expect.objectContaining({ body: 'My study' }),
        talk._id,
      ],
    ]);
  });

  it('stops at a failed details save and keeps the edits unsaved', async () => {
    const { click, names, type } = renderEditor({
      responses: { updateTalkAction: failsWith('Could not save the talk') },
      status: 'published',
    });

    await click(screen.getByTestId('edit-talk-tab-study'));
    await type(screen.getByTestId('talk-study-field'), 'My study');
    await click(screen.getByTestId('edit-talk-tab-content'));
    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await click(mainButton());

    expect(
      await screen.findByText('Could not save the talk')
    ).toBeInTheDocument();
    expect(names()).toEqual(['updateTalkAction']);
    expect(mainButton()).toHaveAttribute('data-save-state', 'dirty');
    expect(screen.queryByRole('dialog', { name: 'Saved' })).toBeNull();
  });

  it('saves details that arrived from elsewhere along with the unsaved edit', async () => {
    const { calls, click, rerenderEditor, type } = renderEditor({
      speakerId: undefined,
      speakers: SPEAKERS,
      status: 'published',
      title: '',
    });

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    rerenderEditor({ scripture: 'Mark 1', speakerId, title: 'God With Us' });
    await click(mainButton());
    await waitForSaved();

    expect(calls).toEqual([
      [
        'updateTalkAction',
        expect.objectContaining({
          scripture: 'John 3',
          speakerId,
          title: 'God With Us',
        }),
        talk._id,
        undefined,
      ],
    ]);
  });

  it('has nothing left to save when the saved talk arrives before the save ends', async () => {
    let finishSave: () => void = () => {};
    const { click, rerenderEditor, type } = renderEditor({
      responses: {
        updateTalkAction: () =>
          // oxlint-disable-next-line promise/avoid-new -- held open until the saved talk has arrived
          new Promise((resolve) => {
            finishSave = () => {
              resolve(SAVED);
            };
          }),
      },
      status: 'published',
    });

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await click(mainButton());
    rerenderEditor({ publishedAt: Date.UTC(2026, 0, 1), scripture: 'John 3' });
    finishSave();

    await waitForSaved();
  });

  it('names a failed study save and opens the Study tab from the sidebar', async () => {
    const { click, type } = renderEditor({
      responses: {
        updateTalkFeatureAction: failsWith('Could not save the study'),
      },
      status: 'published',
    });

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
    const { calls, click, names, type } = renderEditor({
      live: {
        transcript: { _id: 'transcript' },
        transcriptText: { text: 'Old' },
      },
      status: 'published',
    });

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await click(screen.getByTestId('edit-talk-tab-study'));
    await type(screen.getByTestId('talk-study-field'), 'My study');
    await click(screen.getByTestId('edit-talk-tab-transcript'));
    await type(screen.getByTestId('talk-transcript'), ' text ');
    await click(mainButton());

    await waitForSaved();
    expect(names()).toEqual([
      'updateTalkAction',
      'updateTalkFeatureAction',
      'updateTranscript',
    ]);
    expect(calls.at(-1)).toEqual([
      'updateTranscript',
      { talkId: talk._id, text: 'Old text' },
    ]);
  });

  it('names a failed transcript save', async () => {
    const { click, type } = renderEditor({
      live: {
        transcript: { _id: 'transcript' },
        transcriptText: { text: 'Old' },
      },
      responses: {
        updateTranscript: () => Promise.reject(new Error('Could not save')),
      },
      status: 'published',
    });

    await click(screen.getByTestId('edit-talk-tab-transcript'));
    await type(screen.getByTestId('talk-transcript'), ' text');
    await click(mainButton());

    expect(await screen.findByTestId('editor-save-failed')).toHaveTextContent(
      'Transcript not saved'
    );
    expect(mainButton()).toHaveAttribute('data-save-state', 'dirty');
  });

  it('confirms a talk URL change before saving', async () => {
    const { calls, click, type } = renderEditor({ status: 'published' });
    const slug = screen.getByRole('textbox', { name: /Slug/u });

    await click(slug);
    await type(slug, '-again');
    await click(mainButton());

    const dialog = await screen.findByRole('alertdialog', {
      name: 'This will change the talk URL',
    });

    expect(calls).toEqual([]);

    await click(within(dialog).getByRole('button', { name: 'Save Anyway' }));

    await waitForSaved();
    expect(calls).toEqual([
      [
        'updateTalkAction',
        expect.objectContaining({ slug: 'the-cross-again' }),
        talk._id,
        undefined,
      ],
    ]);
  });

  it('shows a Draft badge beside the title and no Status select or Saved line', () => {
    renderEditor();
    const header = screen.getByRole('banner');

    expect(within(header).getByText('Draft')).toBeVisible();
    expect(screen.queryByRole('combobox', { name: 'Status' })).toBeNull();
    expect(screen.queryByTestId('editor-save-state')).toBeNull();
  });

  it('saves a draft from the menu without publishing it', async () => {
    const { click, names, type } = renderEditor();

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await openMenu(click);
    await click(screen.getByRole('menuitem', { name: 'Save draft' }));

    expect(await screen.findByRole('dialog', { name: 'Saved' })).toBeVisible();
    expect(names()).toEqual(['updateTalkAction']);
  });

  it('saves a draft, then publishes it and reads Save once published', async () => {
    const { calls, click, rerenderEditor, type } = renderEditor({
      live: loadedPipeline({ studyProgress: { hasBody: true } }),
    });

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');

    expect(mainButton()).toHaveTextContent('Publish');

    await openMenu(click);

    expect(
      screen.queryByRole('menuitem', { name: 'Unpublish' })
    ).not.toBeInTheDocument();

    await click(mainButton());

    expect(
      await screen.findByRole('dialog', { name: 'Published' })
    ).toBeVisible();
    expect(calls).toEqual([
      [
        'updateTalkAction',
        expect.not.objectContaining({ status: expect.anything() }),
        talk._id,
        undefined,
      ],
      ['publishTalkAction', talk._id],
    ]);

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
    const { calls, click, type } = renderEditor();

    await type(screen.getByLabelText(/Publish date/u), '2020-01-15');
    await click(mainButton());

    expect(
      await screen.findByRole('dialog', { name: 'Published' })
    ).toBeVisible();
    expect(calls).toEqual([
      [
        'updateTalkAction',
        expect.objectContaining({ publishedAt: '2020-01-15' }),
        talk._id,
        undefined,
      ],
      ['publishTalkAction', talk._id],
    ]);
  });

  it('shows the kept publish date on an unpublished talk', () => {
    renderEditor({ publishedAt: Date.parse('2024-03-01T00:00:00.000Z') });

    expect(screen.getByLabelText(/Publish date/u)).toHaveValue('2024-03-01');
  });

  it('shows the error and keeps Publish when publishing fails', async () => {
    const { click } = renderEditor({
      responses: {
        publishTalkAction: failsWith('Add a speaker before publishing.'),
      },
    });

    await click(mainButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Add a speaker before publishing.'
    );
    expect(mainButton()).toHaveTextContent('Publish');
  });

  it('offers Generate, not Cancel, when no run is going', async () => {
    const { click, names } = renderEditor({
      live: loadedPipeline(),
      mediaUrl: YOUTUBE_URL,
    });

    await openMenu(click);

    expect(screen.getByRole('menuitem', { name: /^Generate/u })).toBeVisible();
    expect(screen.queryByRole('menuitem', { name: /^Cancel/u })).toBeNull();

    await click(screen.getByRole('menuitem', { name: /^Generate/u }));

    expect(names()).toEqual(['startGeneration']);
  });

  it('offers Cancel, not Generate, while a stage is running', async () => {
    const { click, names } = renderEditor({
      live: loadedPipeline({ fetch: { status: 'pending' } }),
      mediaUrl: YOUTUBE_URL,
    });

    await openMenu(click);

    expect(
      screen.getByRole('menuitem', { name: /^Cancel generation/u })
    ).toBeVisible();
    expect(screen.queryByRole('menuitem', { name: /^Generate/u })).toBeNull();

    await click(screen.getByRole('menuitem', { name: /^Cancel generation/u }));

    expect(names()).toEqual(['cancelGeneration']);
  });

  it('holds Generate while a new media URL is unsaved', async () => {
    const { clear, click, type } = renderEditor({
      live: loadedPipeline(),
      mediaUrl: YOUTUBE_URL,
    });

    await clear(screen.getByRole('textbox', { name: /Media URL/u }));
    await type(
      screen.getByRole('textbox', { name: /Media URL/u }),
      'https://www.youtube.com/watch?v=other'
    );
    await openMenu(click);

    expect(
      screen.getByRole('menuitem', { name: /^Generate/u })
    ).toHaveAttribute('data-disabled');
  });

  it('links a published talk to its public page and offers View', async () => {
    const { click } = renderEditor({ speakers: SPEAKERS, status: 'published' });

    expect(screen.getByTestId('public-path-link')).toHaveAttribute(
      'href',
      '/talks/john-owen/the-cross'
    );

    await openMenu(click);

    expect(screen.getByRole('menuitem', { name: 'View' })).toBeVisible();
  });

  it('has no public link or View on a draft talk', async () => {
    // The speaker resolves, so draft status is the only reason the link is hidden.
    const { click } = renderEditor({ speakers: SPEAKERS, status: 'draft' });

    expect(screen.queryByTestId('public-path-link')).toBeNull();

    await openMenu(click);

    expect(screen.queryByRole('menuitem', { name: 'View' })).toBeNull();
  });

  it('labels an untitled draft in its heading', () => {
    renderEditor({ title: '' });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Untitled talk' })
    ).toBeVisible();
  });

  it('hides Review suggestions when no suggestion fits an empty field', () => {
    renderEditor({
      detailSuggestions: { status: 'ready', title: 'Other' },
      live: loadedPipeline(),
    });

    expect(screen.queryByTestId('talk-review-suggestions')).toBeNull();
  });

  it('opens the suggestions drawer with its count', async () => {
    const { click } = renderEditor({
      detailSuggestions: { scripture: 'Romans 8', status: 'ready' },
      live: loadedPipeline(),
    });

    await click(screen.getByTestId('talk-review-suggestions'));

    expect(screen.getByTestId('talk-suggestions-drawer')).toBeVisible();
    expect(screen.getByTestId('talk-suggestion-scripture')).toBeVisible();
  });

  it('keeps a draft with no speaker unpublished, flags Speaker and focuses it', async () => {
    const { click, names } = renderEditor({ speakerId: undefined });

    await click(mainButton());

    expect(mainButton()).toHaveTextContent('Publish');
    expect(
      await screen.findByText('Speaker is required to publish')
    ).toBeVisible();
    expect(screen.getByRole('combobox', { name: /Speaker/u })).toHaveFocus();
    expect(names()).toEqual([]);
  });

  it('unpublishes first, then saves unsaved edits as a draft', async () => {
    const { calls, click, type } = renderEditor({ status: 'published' });

    await type(screen.getByRole('textbox', { name: /Scripture/u }), 'John 3');
    await openMenu(click);
    await click(screen.getByRole('menuitem', { name: 'Unpublish' }));

    await waitForSaved();
    expect(calls).toEqual([
      ['unpublishTalkAction', talk._id],
      [
        'updateTalkAction',
        expect.not.objectContaining({ status: expect.anything() }),
        talk._id,
        undefined,
      ],
    ]);
  });

  it('unpublishes while the details are invalid and keeps the edits unsaved', async () => {
    const { clear, click, names } = renderEditor({ status: 'published' });

    await clear(screen.getByRole('textbox', { name: /Media URL/u }));
    await click(screen.getByRole('textbox', { name: /Scripture/u }));
    await openMenu(click);
    await click(screen.getByRole('menuitem', { name: 'Unpublish' }));

    expect(await screen.findByText('Please enter a valid URL')).toBeVisible();
    expect(names()).toEqual(['unpublishTalkAction']);
    expect(mainButton()).toHaveAttribute('data-save-state', 'dirty');
  });

  it('recovers Publish and shows a plain error under the button when publishing throws', async () => {
    const { click } = renderEditor({
      responses: {
        publishTalkAction: () => Promise.reject(new Error('Network down')),
      },
    });

    await click(mainButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.'
    );
    expect(mainButton()).not.toHaveAttribute('data-loading');
  });

  it('keeps Publish available and says so when a draft fails to save', async () => {
    const { click, type } = renderEditor({
      responses: {
        updateTalkAction: () => Promise.reject(new Error('Network down')),
      },
      speakerId: SPEAKERS[0]?._id,
      speakers: SPEAKERS,
    });

    await type(screen.getByRole('textbox', { name: /Title/u }), ' again');
    await openMenu(click);
    await click(screen.getByRole('menuitem', { name: 'Save draft' }));

    expect(await screen.findByTestId('editor-save-failed')).toHaveTextContent(
      'Details not saved'
    );
    expect(
      screen.getByText('Something went wrong. Please try again.')
    ).toBeVisible();
    expect(screen.queryByTestId('editor-publish-reason')).toBeNull();
    expect(mainButton()).toHaveAttribute('data-save-state', 'dirty');
  });

  it('lists the notes the AI left about the summary', () => {
    renderEditor({
      summaryFlags: ['The scripture field does not match the talk.'],
    });

    expect(screen.getByTestId('talk-summary-flags')).toHaveTextContent(
      'The scripture field does not match the talk.'
    );
  });

  it('moves the transcript fetch to the sidebar on the Transcript tab', async () => {
    const { click } = renderEditor({ live: loadedPipeline() });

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

  it('retries a failed transcript fetch from the next step', async () => {
    const { click, names } = renderEditor({
      live: loadedPipeline({
        fetch: {
          errorCode: 'UPSTREAM_ERROR',
          message: 'Transcript service returned an error.',
          status: 'failed',
        },
      }),
    });
    const retry = screen.getByTestId('talk-pipeline-action');

    expect(retry).toHaveTextContent('Retry');

    await click(retry);

    expect(names()).toEqual(['startFetch']);
  });

  it('shows a failed study reason under the main button', () => {
    renderEditor({
      draftStudy: 'Study service returned an error.',
      live: loadedPipeline(),
    });

    expect(screen.getByTestId('talk-pipeline-study')).toHaveTextContent(
      'StudyFailed'
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Study service returned an error.'
    );
    expect(screen.queryByTestId('talk-pipeline-action')).toBeNull();
  });

  it('flags the mobile bar and opens Confirm cost in its drawer', async () => {
    const { calls, click } = renderEditor({
      live: loadedPipeline({
        fetch: {
          errorCode: 'NEEDS_CONFIRMATION',
          message: 'No captions.',
          status: 'failed',
        },
      }),
    });
    const trigger = screen.getByTestId('editor-bar-trigger');

    expect(trigger).toHaveAccessibleName(
      'Show status and progress. Needs attention'
    );

    await click(trigger);

    const drawer = await screen.findByRole('dialog', {
      name: 'Status and progress',
    });
    const confirm = within(drawer).getByTestId('talk-pipeline-action');

    expect(confirm).toHaveTextContent('Confirm cost');

    await click(confirm);

    expect(calls).toEqual([['confirmCost', false]]);
  });

  it('shows no attention on the mobile bar when nothing waits', () => {
    renderEditor({ live: loadedPipeline() });

    expect(screen.getByTestId('editor-bar-trigger')).toHaveAccessibleName(
      'Show status and progress'
    );
    expect(screen.queryByTestId('editor-bar-attention')).toBeNull();
  });

  it('publishes from the mobile bar without opening the drawer', async () => {
    const { click, names } = renderEditor();

    expect(screen.getByTestId('editor-bar-action')).toHaveTextContent(
      'Publish'
    );

    await click(screen.getByTestId('editor-bar-action'));

    expect(
      await screen.findByRole('dialog', { name: 'Published' })
    ).toBeVisible();
    expect(names()).toEqual(['publishTalkAction']);
    expect(
      screen.queryByRole('dialog', { name: 'Status and progress' })
    ).toBeNull();
  });

  it('closes the drawer when Review switches tabs', async () => {
    const { click } = renderEditor({
      live: loadedPipeline({ studyProgress: { hasBody: true } }),
    });

    await click(screen.getByTestId('editor-bar-trigger'));

    const drawer = await screen.findByRole('dialog', {
      name: 'Status and progress',
    });

    const review = within(drawer).getByTestId('talk-pipeline-action');

    expect(review).toHaveTextContent('Review');

    await click(review);

    expect(screen.getByTestId('edit-talk-tab-study')).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Status and progress' })
      ).toBeNull();
    });
  });
});
