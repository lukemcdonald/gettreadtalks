'use client';

import type { FunctionReturnType } from 'convex/server';

import { useAction, useQuery } from 'convex/react';
import { CircleAlertIcon } from 'lucide-react';
import { useState } from 'react';

import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardPanel,
  CardTitle,
  Checkbox,
  Label,
  Skeleton,
} from '@/components/ui';
import { Link } from '@/components/ui/link';
import { api } from '@/convex/_generated/api';
import { reportUnexpectedError } from '@/services/errors/user-facing';

type AuthRequest = NonNullable<
  FunctionReturnType<typeof api.mcp.getAuthRequest>
>;

type Decision = 'allow' | 'deny';

const RETRY_MESSAGE = 'That did not go through. Please try again.';

/**
 * Where the browser goes after a decision. Only https shows a bare host; any
 * other scheme is named so a custom app link cannot pose as a website.
 */
function formatRedirectTarget(redirectUri: string) {
  try {
    const url = new URL(redirectUri);

    if (url.protocol === 'https:') {
      return url.host;
    }

    if (url.protocol === 'http:') {
      return url.origin;
    }

    return `${url.protocol} (an app on this device)`;
  } catch {
    return redirectUri;
  }
}

export function ConsentCardSkeleton() {
  return (
    <Card className="w-full max-w-lg">
      <CardHeader>
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-full" />
      </CardHeader>
      <CardPanel className="space-y-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-2/3" />
      </CardPanel>
      <CardFooter className="justify-end gap-2">
        <Skeleton className="h-9 w-20" />
        <Skeleton className="h-9 w-20" />
      </CardFooter>
    </Card>
  );
}

function ConsentMessage({
  description,
  title,
}: {
  description: string;
  title: string;
}) {
  return (
    <Card className="w-full max-w-lg">
      <CardHeader>
        <CardTitle render={<h2>{title}</h2>} />
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardFooter>
        <Link className="text-sm hover:underline" href="/">
          Back to TREAD Talks
        </Link>
      </CardFooter>
    </Card>
  );
}

function ConsentForm({
  request,
  requestId,
}: {
  request: AuthRequest;
  requestId: string;
}) {
  const authorize = useAction(api.mcp.authorize);
  const [codeConfirmed, setCodeConfirmed] = useState(false);
  const [deciding, setDeciding] = useState<Decision | null>(null);
  const [done, setDone] = useState<Decision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isDevice = request.kind === 'device';
  const clientName = request.clientName ?? 'An AI agent';

  async function decide(decision: Decision) {
    const approve = decision === 'allow';
    setDeciding(decision);
    setError(null);

    try {
      const { redirectUrl } = await authorize({
        approve,
        requestId,
        ...(approve && isDevice ? { userCode: request.userCode } : {}),
      });

      if (redirectUrl) {
        window.location.assign(redirectUrl);
        return;
      }

      setDone(decision);
    } catch (error_) {
      reportUnexpectedError(error_, { context: { feature: 'mcp-consent' } });
      setError(RETRY_MESSAGE);
    }

    // Skipped on redirect, so the buttons stay disabled while the browser leaves.
    setDeciding(null);
  }

  if (done) {
    return (
      <ConsentMessage
        description="You can close this tab and go back to your agent."
        title={done === 'allow' ? 'Access allowed' : 'Access denied'}
      />
    );
  }

  return (
    <Card className="w-full max-w-lg">
      <CardHeader>
        <CardTitle
          render={<h2>Allow access to your {request.serverName}?</h2>}
        />
        <CardDescription data-testid="consent-client-name">
          {clientName} (name reported by the agent, unverified) wants to:
        </CardDescription>
      </CardHeader>
      <CardPanel className="space-y-4">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {request.scopes.map((scope) => (
            <li key={scope.name}>{scope.description}</li>
          ))}
        </ul>
        {request.redirectUri && (
          <p className="text-muted-foreground text-sm">
            After you choose, you will be sent to{' '}
            <span className="text-foreground font-medium">
              {formatRedirectTarget(request.redirectUri)}
            </span>
            .
          </p>
        )}
        {isDevice && (
          <div className="space-y-2">
            <p className="text-sm">
              Only continue if you started this from your own agent. If someone
              sent you this link or code, deny it.
            </p>
            <p className="text-muted-foreground text-sm">
              Your agent should be showing this code:
            </p>
            <p className="text-2xl font-semibold tracking-widest">
              {request.userCode}
            </p>
            <Label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={codeConfirmed}
                onCheckedChange={(checked) => setCodeConfirmed(checked)}
              />
              This code matches the one my agent shows
            </Label>
          </div>
        )}
        {error && (
          <Alert variant="error">
            <CircleAlertIcon />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </CardPanel>
      <CardFooter className="justify-end gap-2">
        <Button
          disabled={deciding !== null}
          loading={deciding === 'deny'}
          onClick={() => decide('deny')}
          variant="outline"
        >
          Deny
        </Button>
        <Button
          disabled={deciding !== null || (isDevice && !codeConfirmed)}
          loading={deciding === 'allow'}
          onClick={() => decide('allow')}
        >
          Allow
        </Button>
      </CardFooter>
    </Card>
  );
}

/**
 * Lets the signed-in user approve or deny an MCP client's access request.
 */
export function ConsentCard({ requestId }: { requestId: string }) {
  const request = useQuery(api.mcp.getAuthRequest, { requestId });

  if (request === undefined) {
    return <ConsentCardSkeleton />;
  }

  if (request === null || request.status !== 'pending') {
    return (
      <ConsentMessage
        description="This connection request is no longer valid. Start again from your agent."
        title="Nothing to approve"
      />
    );
  }

  return <ConsentForm request={request} requestId={requestId} />;
}
