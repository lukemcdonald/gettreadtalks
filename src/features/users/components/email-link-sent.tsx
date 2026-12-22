import type { ReactNode } from 'react';

interface EmailLinkSentProps {
  children?: ReactNode;
  email: string;
}

export function EmailLinkSent({ children, email }: EmailLinkSentProps) {
  return (
    <div className="space-y-4" data-testid="email-link-sent">
      <output className="block text-sm">
        We sent a link to <strong>{email}</strong>. Open it in this browser to
        continue.
      </output>
      {children}
    </div>
  );
}
