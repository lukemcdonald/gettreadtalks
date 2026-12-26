import type { AffiliateLink } from '@/features/affiliate-links/types';

import Image from 'next/image';

import { Link } from '@/components/ui/link';

interface AffiliateCardProps {
  affiliateLink: Pick<AffiliateLink, 'imageUrl' | 'title' | 'url'>;
}

export function AffiliateCard({ affiliateLink }: AffiliateCardProps) {
  const { imageUrl, title, url } = affiliateLink;

  return (
    <Link
      className="text-muted-foreground hover:text-foreground flex flex-col gap-2 transition-colors sm:flex-row sm:gap-4"
      href={url}
      rel="sponsored noopener noreferrer"
      target="_blank"
    >
      {!!imageUrl && (
        <Image
          alt=""
          className="h-32 w-auto shrink-0 self-start rounded-sm sm:h-28"
          height={128}
          src={imageUrl}
          width={128}
        />
      )}
      <span className="space-y-1">
        <span className="block">{title}</span>
        <span className="text-muted-foreground block text-xs">
          We may earn a commission.
        </span>
      </span>
    </Link>
  );
}
