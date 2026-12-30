'use client';

import { CheckIcon, ShareIcon } from 'lucide-react';
import { useState } from 'react';

import { ActionButton, toastManager } from '@/components/ui';
import { reportUnexpectedError } from '@/services/errors';

type ShareMethod = 'clipboard' | 'share_api';

interface ShareButtonProps {
  copy?: (text: string) => Promise<void>;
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

function copyToClipboard(text: string) {
  return navigator.clipboard.writeText(text);
}

export function ShareButton({
  copy = copyToClipboard,
  onShare,
  share,
  title,
}: ShareButtonProps) {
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
      await copy(url);
      onShare?.('clipboard');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toastManager.add({
        title: reportUnexpectedError(error, {
          fingerprint: ['error', 'copyShareLink'],
        }),
        type: 'error',
      });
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
