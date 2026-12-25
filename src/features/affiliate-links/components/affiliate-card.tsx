import type { AffiliateLink } from '@/features/affiliate-links/types';

import Image from 'next/image';

import { Link } from '@/components/ui/link';

interface AffiliateCardProps {
  affiliateLink: Pick<AffiliateLink, 'imageUrl' | 'title' | 'url'>;
}

export function AffiliateCard({ affiliateLink }: AffiliateCardProps) {
  const { imageUrl, title, url } = affiliateLink;

  return (
    <div className="space-y-2">
      <Link
        className="text-muted-foreground hover:text-foreground block space-y-2 transition-colors"
        href={url}
        rel="sponsored noopener noreferrer"
        target="_blank"
      >
        {!!imageUrl && (
          <Image
            alt=""
            className="h-32 w-auto rounded-sm"
            height={128}
            src={imageUrl}
            width={128}
          />
        )}
        <span className="block">{title}</span>
      </Link>
      <p className="text-muted-foreground text-xs">
        We may earn a commission if you buy through this link.
      </p>
    </div>
  );
}
