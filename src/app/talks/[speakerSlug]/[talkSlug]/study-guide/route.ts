import { getSpeakerName } from '@/features/speakers/utils';
import { buildStudyGuidePdf } from '@/features/talks/components/study-guide-document';
import { loadTalkBySlug } from '@/features/talks/queries/load-talk-by-slug';
import { loadTalkBySlugAdmin } from '@/features/talks/queries/load-talk-by-slug-admin';
import { buildStudyGuideFilename, buildTalkPath } from '@/features/talks/utils';
import { buildAbsoluteUrl } from '@/lib/entities/paths';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ speakerSlug: string; talkSlug: string }> }
) {
  const { speakerSlug, talkSlug } = await params;
  const talkResult =
    (await loadTalkBySlug(speakerSlug, talkSlug)) ??
    (await loadTalkBySlugAdmin(speakerSlug, talkSlug));

  if (!talkResult?.studyBody) {
    return new Response('Not found', { status: 404 });
  }

  const { speaker, studyBody, summary, talk } = talkResult;
  const pdf = await buildStudyGuidePdf({
    scripture: talk.scripture,
    speakerName: getSpeakerName(speaker),
    studyBody,
    summary,
    talkUrl: buildAbsoluteUrl(buildTalkPath({ slug: talk.slug, speaker })),
    title: talk.title,
  });

  return new Response(new Uint8Array(pdf), {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Disposition': `inline; filename="${buildStudyGuideFilename(talk.title)}"`,
      'Content-Type': 'application/pdf',
    },
  });
}
