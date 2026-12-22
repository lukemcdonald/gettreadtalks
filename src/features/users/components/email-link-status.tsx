import type { Route } from 'next';

import { CircleAlertIcon } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui';
import { Link } from '@/components/ui/link';

interface EmailLinkStatusProps {
  error?: string;
  restartHref: Route;
  restartLabel: string;
}

/** The checking and failed states of a page opened from an emailed link. */
export function EmailLinkStatus({
  error,
  restartHref,
  restartLabel,
}: EmailLinkStatusProps) {
  if (!error) {
    return (
      <p className="text-muted-foreground text-sm">Checking your link...</p>
    );
  }

  return (
    <div className="space-y-4">
      <Alert variant="error">
        <CircleAlertIcon />
        <AlertTitle>That link did not work</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
      <Link
        className="text-muted-foreground text-sm hover:underline"
        href={restartHref}
      >
        {restartLabel}
      </Link>
    </div>
  );
}
