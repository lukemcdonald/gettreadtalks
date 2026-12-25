import type { AffiliateLink } from '@/features/affiliate-links/types';

import { Suspense } from 'react';

import { ErrorBoundary } from '@/components/error-boundary';
import { FooterAffiliateFallback } from '@/components/site-footer/footer-affiliate-fallback';
import { FooterTitle } from '@/components/site-footer/footer-title';
import { AffiliateCard } from '@/features/affiliate-links/components/affiliate-card';
import { AffiliateCardSkeleton } from '@/features/affiliate-links/components/affiliate-card-skeleton';
import { loadFeaturedAffiliateLinks } from '@/features/affiliate-links/queries/load-featured-affiliate-links';
import { rotateCachedContent } from '@/utils';

async function DailyAffiliateCard({
  affiliateLinks,
}: {
  affiliateLinks: AffiliateLink[];
}) {
  const [affiliateLink] = await rotateCachedContent(affiliateLinks);

  return <AffiliateCard affiliateLink={affiliateLink} />;
}

async function FeaturedAffiliate() {
  const affiliateLinks = await loadFeaturedAffiliateLinks();

  if (affiliateLinks.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      <FooterTitle>Affiliate</FooterTitle>
      <Suspense fallback={<AffiliateCardSkeleton />}>
        <DailyAffiliateCard affiliateLinks={affiliateLinks} />
      </Suspense>
    </div>
  );
}

/** The footer is on every page, so a failed read must not reach the root error boundary. */
export function FooterAffiliate() {
  return (
    <ErrorBoundary fallback={FooterAffiliateFallback}>
      <Suspense fallback={null}>
        <FeaturedAffiliate />
      </Suspense>
    </ErrorBoundary>
  );
}
