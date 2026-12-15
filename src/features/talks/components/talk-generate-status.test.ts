import { NO_TRANSCRIPT_SOURCE_MESSAGE } from '@/convex/model/talks/summary/prompt';
import { TALK_DRAFT_PENDING } from '@/convex/model/talks/validators';
import { describe, expect, it } from '@/test';

import {
  TALK_CREATE_DRAFT_HINT,
  formatTalkCreateGenerationHint,
  getTalkGenerationStatus,
  getTalkNextStep,
  getTalkSummaryEditorValue,
  shouldOpenTalkStudyPreview,
} from './talk-generate-status';

const youtube = 'https://www.youtube.com/watch?v=jNQXAC9IVRw';
const audio = 'https://example.com/talk.mp3';

function status(
  overrides: Partial<Parameters<typeof getTalkGenerationStatus>[0]> = {}
) {
  return getTalkGenerationStatus({
    fetch: null,
    hasTranscript: false,
    mediaUrl: youtube,
    study: null,
    ...overrides,
  });
}

describe('formatTalkCreateGenerationHint', () => {
  it('explains background drafts for any media URL and stays quiet until one exists', () => {
    expect(formatTalkCreateGenerationHint('')).toBeNull();
    expect(formatTalkCreateGenerationHint('  ')).toBeNull();
    expect(formatTalkCreateGenerationHint(youtube)).toBe(
      TALK_CREATE_DRAFT_HINT
    );
    expect(formatTalkCreateGenerationHint(audio)).toBe(TALK_CREATE_DRAFT_HINT);
    expect(formatTalkCreateGenerationHint('not a url')).toBe(
      NO_TRANSCRIPT_SOURCE_MESSAGE
    );
  });
});

describe('getTalkSummaryEditorValue', () => {
  it('uses a real draft, never a pending or failure sentinel', () => {
    expect(getTalkSummaryEditorValue(null)).toBe('');
    expect(
      getTalkSummaryEditorValue({ draftSummary: TALK_DRAFT_PENDING })
    ).toBe('');
    expect(
      getTalkSummaryEditorValue({
        draftSummary: 'Summary service returned an error.',
      })
    ).toBe('');
    expect(
      getTalkSummaryEditorValue({
        draftSummary: TALK_DRAFT_PENDING,
        summary: 'Public summary.',
      })
    ).toBe('Public summary.');
    expect(getTalkSummaryEditorValue({ draftSummary: 'Draft summary.' })).toBe(
      'Draft summary.'
    );
  });
});

describe('shouldOpenTalkStudyPreview', () => {
  it('opens preview only when a body arrives and the editor is not dirty', () => {
    expect(
      shouldOpenTalkStudyPreview({
        hadBody: false,
        hasBody: true,
        isDirty: false,
      })
    ).toBe(true);
    expect(
      shouldOpenTalkStudyPreview({
        hadBody: false,
        hasBody: true,
        isDirty: true,
      })
    ).toBe(false);
    expect(
      shouldOpenTalkStudyPreview({
        hadBody: true,
        hasBody: true,
        isDirty: false,
      })
    ).toBe(false);
    expect(
      shouldOpenTalkStudyPreview({
        hadBody: false,
        hasBody: false,
        isDirty: false,
      })
    ).toBe(false);
  });
});

describe('getTalkGenerationStatus', () => {
  it('keeps study waiting while the summary is generating after a ready transcript', () => {
    expect(
      status({
        draftSummary: TALK_DRAFT_PENDING,
        fetch: { status: 'success' },
        hasTranscript: true,
      })
    ).toEqual({
      details: { kind: 'missing' },
      study: { kind: 'waiting' },
      summary: { kind: 'generating' },
      transcript: { kind: 'ready' },
    });
  });

  it('restores draft and saved states on reopen', () => {
    expect(
      status({
        draftSummary: 'Draft summary.',
        fetch: { status: 'success' },
        hasTranscript: true,
        study: { hasBody: true },
      })
    ).toEqual({
      details: { kind: 'missing' },
      study: { kind: 'draft' },
      summary: { kind: 'draft' },
      transcript: { kind: 'ready' },
    });

    expect(
      status({
        fetch: { status: 'success' },
        hasTranscript: true,
        study: { hasBody: true },
        summary: 'Saved summary.',
      })
    ).toEqual({
      details: { kind: 'missing' },
      study: { kind: 'draft' },
      summary: { kind: 'saved' },
      transcript: { kind: 'ready' },
    });
  });

  it('surfaces failures without treating them as queued work', () => {
    expect(
      status({
        fetch: {
          message: 'No captions are available for this talk.',
          status: 'failed',
        },
      })
    ).toEqual({
      details: { kind: 'missing' },
      study: { kind: 'missing' },
      summary: { kind: 'missing' },
      transcript: {
        kind: 'failed',
        message: 'No captions are available for this talk.',
      },
    });

    expect(
      status({
        draftStudy: 'Study service returned an error.',
        draftSummary: 'Summary service returned an error.',
        fetch: { status: 'success' },
        hasTranscript: true,
      })
    ).toEqual({
      details: { kind: 'missing' },
      study: {
        kind: 'failed',
        message: 'Study service returned an error.',
      },
      summary: {
        kind: 'failed',
        message: 'Summary service returned an error.',
      },
      transcript: { kind: 'ready' },
    });
  });

  it('waits on a cost confirmation instead of calling it failed', () => {
    const { transcript } = status({
      fetch: {
        cost: { creditsLeft: 100, creditsResetAt: Date.UTC(2026, 11, 1, 12) },
        errorCode: 'NEEDS_CONFIRMATION',
        message: 'Needs confirmation.',
        status: 'failed',
      },
    });

    expect(transcript.kind).toBe('waiting');
    expect(transcript.message).toMatch(
      /^Confirm the cost to generate a transcript\./u
    );
    expect(transcript.message).toContain('100 credits left.');

    expect(
      status({
        fetch: {
          errorCode: 'OVER_BUDGET',
          message: 'Over budget.',
          status: 'failed',
        },
      }).transcript.kind
    ).toBe('failed');
  });

  it('marks a missing media URL unavailable and never waiting', () => {
    expect(
      status({
        mediaUrl: 'not a url',
      })
    ).toEqual({
      details: { kind: 'missing' },
      study: { kind: 'unavailable' },
      summary: { kind: 'unavailable' },
      transcript: { kind: 'unavailable' },
    });
  });

  it('treats a pending manual fetch as unknown downstream intent', () => {
    expect(
      status({
        fetch: { status: 'pending' },
        hasTranscript: false,
      })
    ).toEqual({
      details: { kind: 'missing' },
      study: { kind: 'missing' },
      summary: { kind: 'missing' },
      transcript: { kind: 'fetching' },
    });
  });

  it('shows Ready for a saved non-YouTube transcript', () => {
    expect(
      status({
        hasTranscript: true,
        mediaUrl: audio,
      })
    ).toEqual({
      details: { kind: 'missing' },
      study: { kind: 'missing' },
      summary: { kind: 'missing' },
      transcript: { kind: 'ready' },
    });
  });

  it('marks media the transcript service rejects as unavailable, not failed', () => {
    expect(
      status({
        fetch: {
          errorCode: 'UNSUPPORTED_URL',
          message: 'Unsupported.',
          status: 'failed',
        },
        mediaUrl: audio,
      })
    ).toEqual({
      details: { kind: 'missing' },
      study: { kind: 'unavailable' },
      summary: { kind: 'unavailable' },
      transcript: { kind: 'unavailable', message: 'Unsupported.' },
    });
  });

  it('keeps summary and study available from a saved transcript after a rejected URL', () => {
    expect(
      status({
        fetch: {
          errorCode: 'UNSUPPORTED_URL',
          message: 'Unsupported.',
          status: 'failed',
        },
        hasTranscript: true,
        mediaUrl: audio,
      })
    ).toEqual({
      details: { kind: 'missing' },
      study: { kind: 'missing' },
      summary: { kind: 'missing' },
      transcript: { kind: 'ready' },
    });
  });

  it('reads a missing summary or study service as Off, not failed', () => {
    expect(
      status({
        draftStudy: 'Study service is not configured.',
        draftSummary: 'Summary service is not configured.',
        fetch: { status: 'success' },
        hasTranscript: true,
      })
    ).toEqual({
      details: { kind: 'missing' },
      study: { kind: 'off', message: 'Study service is not configured.' },
      summary: { kind: 'off', message: 'Summary service is not configured.' },
      transcript: { kind: 'ready' },
    });
  });

  it('keeps saved content over an Off service', () => {
    expect(
      status({
        draftStudy: 'Study service is not configured.',
        draftSummary: 'Summary service is not configured.',
        hasTranscript: true,
        study: { hasBody: true },
        summary: 'Saved summary.',
      })
    ).toMatchObject({
      study: { kind: 'draft' },
      summary: { kind: 'saved' },
    });
  });

  it('keeps saved content when a later attempt failed', () => {
    expect(
      status({
        draftStudy: 'Study service returned an error.',
        draftSummary: 'Summary service returned an error.',
        fetch: { status: 'success' },
        hasTranscript: true,
        study: { hasBody: true },
        summary: 'Saved summary.',
      })
    ).toEqual({
      details: { kind: 'missing' },
      study: { kind: 'draft' },
      summary: { kind: 'saved' },
      transcript: { kind: 'ready' },
    });
  });

  it('leaves idle YouTube talks missing instead of inventing a queue', () => {
    expect(status()).toEqual({
      details: { kind: 'missing' },
      study: { kind: 'missing' },
      summary: { kind: 'missing' },
      transcript: { kind: 'missing' },
    });
  });

  it('maps detail suggestions to the details stage', () => {
    expect(status().details).toEqual({ kind: 'missing' });
    expect(
      status({ detailSuggestions: { status: 'pending' } }).details
    ).toEqual({ kind: 'generating' });
    expect(status({ detailSuggestions: { status: 'ready' } }).details).toEqual({
      kind: 'ready',
    });
    expect(
      status({
        detailSuggestions: { message: 'Could not suggest.', status: 'failed' },
      }).details
    ).toEqual({ kind: 'failed', message: 'Could not suggest.' });
  });

  it('shows a canceled transcript fetch as not fetched, not failed', () => {
    expect(status({ fetch: { status: 'canceled' } }).transcript).toEqual({
      kind: 'missing',
    });
  });

  it('maps study progress from hasBody, not study text', () => {
    expect(
      status({
        fetch: { status: 'success' },
        hasTranscript: true,
        study: { hasBody: true },
      }).study
    ).toEqual({ kind: 'draft' });
    expect(
      status({
        fetch: { status: 'success' },
        hasTranscript: true,
        study: { hasBody: false },
      }).study
    ).toEqual({ kind: 'missing' });
  });

  it('does not treat pending as saved summary text', () => {
    expect(
      status({
        draftSummary: TALK_DRAFT_PENDING,
        hasTranscript: true,
        summary: '',
      }).summary
    ).toEqual({ kind: 'generating' });
  });
});

describe('getTalkNextStep', () => {
  const settled = {
    details: { kind: 'missing' },
    study: { kind: 'missing' },
    summary: { kind: 'saved' },
    transcript: { kind: 'ready' },
  } as const;

  function nextStep(
    overrides: Partial<Parameters<typeof getTalkNextStep>[0]> = {}
  ) {
    return getTalkNextStep({
      canRetryTranscript: true,
      isStudyReviewed: false,
      stages: settled,
      ...overrides,
    });
  }

  it('asks to confirm the transcript cost before anything else', () => {
    expect(
      nextStep({
        stages: {
          ...settled,
          study: { kind: 'draft' },
          transcript: { kind: 'waiting' },
        },
      })
    ).toEqual({ action: 'confirm-cost', step: 'transcript' });
  });

  it('offers a transcript retry only when retrying is allowed', () => {
    const stages = { ...settled, transcript: { kind: 'failed' } } as const;

    expect(nextStep({ stages })).toEqual({
      action: 'retry-transcript',
      step: 'transcript',
    });
    expect(nextStep({ canRetryTranscript: false, stages })).toBeNull();
  });

  it('leaves a failed summary or study to its reason, with no retry step', () => {
    expect(
      nextStep({ stages: { ...settled, summary: { kind: 'failed' } } })
    ).toBeNull();
    expect(
      nextStep({ stages: { ...settled, study: { kind: 'failed' } } })
    ).toBeNull();
  });

  it('never makes an Off service a step, and still points past it', () => {
    expect(
      nextStep({
        stages: {
          ...settled,
          study: { kind: 'off' },
          summary: { kind: 'off' },
        },
      })
    ).toBeNull();
    expect(
      nextStep({
        stages: {
          ...settled,
          study: { kind: 'draft' },
          summary: { kind: 'off' },
        },
      })
    ).toEqual({ action: 'review', step: 'study' });
  });

  it('points at a summary draft before a study draft', () => {
    expect(
      nextStep({
        stages: {
          ...settled,
          study: { kind: 'draft' },
          summary: { kind: 'draft' },
        },
      })
    ).toEqual({ action: 'review', step: 'summary' });
  });

  it('points at an unreviewed study draft', () => {
    expect(
      nextStep({ stages: { ...settled, study: { kind: 'draft' } } })
    ).toEqual({ action: 'review', step: 'study' });
  });

  it('offers nothing on an unpublished talk once every stage is settled', () => {
    expect(nextStep()).toBeNull();
    expect(
      nextStep({
        isStudyReviewed: true,
        stages: { ...settled, study: { kind: 'draft' } },
      })
    ).toBeNull();
    expect(
      nextStep({
        stages: {
          details: { kind: 'missing' },
          study: { kind: 'unavailable' },
          summary: { kind: 'unavailable' },
          transcript: { kind: 'unavailable' },
        },
      })
    ).toBeNull();
  });

  it('offers nothing once the study has been opened', () => {
    expect(
      nextStep({
        isStudyReviewed: true,
        stages: { ...settled, study: { kind: 'draft' } },
      })
    ).toBeNull();
  });
});
