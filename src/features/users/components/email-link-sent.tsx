import type { ReactNode } from 'react';

interface EmailLinkSentProps {
  children?: ReactNode;
  email: string;
}

export function EmailLinkSent({ children, email }: EmailLinkSentProps) {
  return (
    <div className="space-y-4">
      <p className="text-sm">
        We sent a link to <strong>{email}</strong>. Open it in this browser to
        continue.
      </p>
      {children}
    </div>
  );
}
