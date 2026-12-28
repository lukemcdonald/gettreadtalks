'use client';

import type { Speaker } from '@/features/speakers/types';

import { ExternalLinkIcon } from 'lucide-react';

import { Link } from '@/components/ui/link';
import { track } from '@/services/analytics';
import { cn } from '@/utils';

interface SpeakerMinistryLinkProps {
  className?: string;
  speaker: Pick<Speaker, '_id' | 'ministry' | 'slug' | 'websiteUrl'>;
}

export function SpeakerMinistryLink({
  className,
  speaker,
}: SpeakerMinistryLinkProps) {
  const { _id, ministry, slug, websiteUrl } = speaker;

  if (!websiteUrl) {
    return ministry ? <span className={className}>{ministry}</span> : null;
  }

  return (
    <Link
      className={cn(
        'inline-flex items-center gap-1.5 transition-colors hover:underline',
        className
      )}
      href={websiteUrl}
      onClick={() =>
        track('speaker_link_clicked', {
          link_type: ministry ? 'ministry' : 'website',
          speaker_id: _id,
          speaker_slug: slug,
          url: websiteUrl,
        })
      }
      target="_blank"
    >
      {ministry || 'Website'}
      <ExternalLinkIcon className="size-3.5" />
    </Link>
  );
}
