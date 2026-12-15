import { ExternalLinkIcon } from 'lucide-react';

import { Link } from '../link';

/** The live page for published content, shown under the field that sets its URL. */
export function PublicPathLink({ path }: { path: string }) {
  return (
    <Link
      className="inline-flex items-center gap-1 underline underline-offset-4"
      data-testid="public-path-link"
      href={path}
      prefetch={false}
      target="_blank"
    >
      {path}
      <ExternalLinkIcon aria-hidden className="size-3" />
    </Link>
  );
}
