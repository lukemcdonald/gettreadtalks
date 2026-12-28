'use client';

import { CheckIcon, ShareIcon } from 'lucide-react';
import { useState } from 'react';

import { ActionButton } from '@/components/ui';

type ShareMethod = 'clipboard' | 'share_api';

interface ShareButtonProps {
  onShare?: (method: ShareMethod) => void;
  share?: (data: ShareData) => Promise<void>;
  title: string;
}

function getNativeShare() {
  if (!navigator.share) {
    return;
  }

  return (data: ShareData) => navigator.share(data);
}

export function ShareButton({ onShare, share, title }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = window.location.href;
    const shareLink = share ?? getNativeShare();

    if (shareLink) {
      try {
        await shareLink({ title, url });
        onShare?.('share_api');
        return;
      } catch (error) {
        if ((error as Error).name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      onShare?.('clipboard');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy link:', error);
    }
  };

  return (
    <ActionButton
      icon={copied ? CheckIcon : ShareIcon}
      label={copied ? 'Link copied' : 'Share'}
      onClick={handleShare}
    />
  );
}
