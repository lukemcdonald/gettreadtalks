import { Link } from '@/components/ui/link';

interface TalkCardSubtitleProps {
  format?: string | null;
  scripture?: string | null;
  speakerHref?: string;
  speakerName?: string;
}

function SubtitleSeparator() {
  return (
    <span aria-hidden="true" className="shrink-0 px-1">
      ·
    </span>
  );
}

function SpeakerName({ href, name }: { href?: string; name: string }) {
  if (href) {
    return (
      <Link
        className="relative z-10 shrink-0 hover:underline"
        href={href}
        prefetch="intent"
      >
        {name}
      </Link>
    );
  }

  return <span className="shrink-0">{name}</span>;
}

export function TalkCardSubtitle({
  format,
  scripture,
  speakerHref,
  speakerName,
}: TalkCardSubtitleProps) {
  if (!(format || scripture || speakerName)) {
    return;
  }

  return (
    <span className="flex min-w-0 items-baseline">
      {speakerName ? (
        <SpeakerName href={speakerHref} name={speakerName} />
      ) : null}
      {speakerName && (scripture || format) ? <SubtitleSeparator /> : null}
      {scripture ? <span className="min-w-0 truncate">{scripture}</span> : null}
      {scripture && format ? <SubtitleSeparator /> : null}
      {format ? <span className="shrink-0">{format}</span> : null}
    </span>
  );
}
