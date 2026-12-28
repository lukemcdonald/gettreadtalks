'use client';

import type { MediaTrackingContext } from './types';

import { ExternalLinkIcon } from 'lucide-react';
import { usePathname } from 'next/navigation';

import { Button } from '@/components/ui';
import { Link } from '@/components/ui/link';

import { AudioPlayer } from './media/audio-player';
import { VideoPlayer } from './media/video-player';
import { VimeoEmbed } from './media/vimeo-embed';
import { YouTubeEmbed } from './media/youtube-embed';
import { detectMediaType, isVideoMediaType } from './utils';
import { VideoFrame } from './video-frame';

interface MediaEmbedProps {
  mediaUrl: string;
  title: string;
  trackingContext: MediaTrackingContext;
}

export function MediaEmbed({
  mediaUrl,
  title,
  trackingContext,
}: MediaEmbedProps) {
  const pathname = usePathname();
  const media = detectMediaType(mediaUrl);
  const content = (
    <>
      {media.type === 'audio' && (
        <AudioPlayer src={media.src} trackingContext={trackingContext} />
      )}
      {media.type === 'unknown' && (
        <Button
          className="rounded-full"
          render={<Link href={media.href} target="_blank" />}
          size="xl"
        >
          <ExternalLinkIcon className="h-4 w-4" />
          Open Media
        </Button>
      )}
      {media.type === 'video' && (
        <VideoPlayer src={media.src} trackingContext={trackingContext} />
      )}
      {media.type === 'vimeo' && <VimeoEmbed id={media.id} title={title} />}
      {media.type === 'youtube' && <YouTubeEmbed id={media.id} title={title} />}
    </>
  );

  if (isVideoMediaType(mediaUrl)) {
    return <VideoFrame key={pathname}>{content}</VideoFrame>;
  }

  return (
    <div className="text-center" key={pathname}>
      {content}
    </div>
  );
}
