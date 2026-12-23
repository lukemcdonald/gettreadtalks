'use client';

import type { FunctionReturnType } from 'convex/server';
import type { FormEvent } from 'react';

import { useAction, useMutation, useQuery } from 'convex/react';
import { CircleAlertIcon } from 'lucide-react';
import { useId, useState } from 'react';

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
  Input,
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
  testId,
  title,
}: {
  description: string;
  testId: string;
  title: string;
}) {
  return (
    <Card className="w-full max-w-lg" data-testid={testId}>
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
  onDecided,
  onDeciding,
  request,
  requestId,
}: {
  onDecided: (decision: Decision) => void;
  onDeciding: (active: boolean) => void;
  request: AuthRequest;
  requestId: string;
}) {
  const authorize = useAction(api.mcp.authorize);
  const [codeConfirmed, setCodeConfirmed] = useState(false);
  const [deciding, setDeciding] = useState<Decision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isDevice = request.kind === 'device';
  const clientName = request.clientName ?? 'An AI agent';

  async function decide(decision: Decision) {
    const approve = decision === 'allow';
    setDeciding(decision);
    setError(null);
    onDeciding(true);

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

      onDecided(decision);
      return;
    } catch (error_) {
      reportUnexpectedError(error_, { context: { feature: 'mcp-consent' } });
      setError(RETRY_MESSAGE);
    }

    // Only reached on failure; a redirect keeps the buttons disabled while the browser leaves.
    setDeciding(null);
    onDeciding(false);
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
 * Asks for the code a device-flow agent shows when the page opens without a
 * request id, as it does from the bare verification link.
 */
function ConsentCodeEntry({
  onFound,
}: {
  onFound: (requestId: string) => void;
}) {
  const findAuthRequest = useMutation(api.mcp.findAuthRequest);
  const inputId = useId();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  async function find(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSearching(true);

    try {
      const requestId = await findAuthRequest({
        userCode: code.trim().toUpperCase(),
      });

      if (requestId) {
        onFound(requestId);
        return;
      }

      setError(
        'No request matches that code. Check the code your agent shows.'
      );
    } catch (error_) {
      reportUnexpectedError(error_, { context: { feature: 'mcp-consent' } });
      setError(RETRY_MESSAGE);
    }

    setSearching(false);
  }

  return (
    <Card className="w-full max-w-lg" data-testid="consent-code-entry">
      <form onSubmit={find}>
        <CardHeader>
          <CardTitle render={<h2>Connect an agent</h2>} />
          <CardDescription>
            Enter the code your agent shows. Only continue if you started this
            from your own agent.
          </CardDescription>
        </CardHeader>
        <CardPanel className="space-y-2">
          <Label htmlFor={inputId}>Code</Label>
          <Input
            autoComplete="off"
            id={inputId}
            onChange={(event) => setCode(event.target.value)}
            required
            value={code}
          />
          {error && (
            <Alert variant="error">
              <CircleAlertIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </CardPanel>
        <CardFooter className="justify-end">
          <Button loading={searching} type="submit">
            Continue
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

function ConsentRequest({ requestId }: { requestId: string }) {
  const request = useQuery(api.mcp.getAuthRequest, { requestId });
  const [decided, setDecided] = useState<Decision | null>(null);
  // Held while a decision is in flight, so the live status flipping away
  // from pending does not swap the form for the invalid message.
  const [heldRequest, setHeldRequest] = useState<AuthRequest | null>(null);

  if (decided) {
    return (
      <ConsentMessage
        description="You can close this tab and go back to your agent."
        testId="consent-done"
        title={decided === 'allow' ? 'Access allowed' : 'Access denied'}
      />
    );
  }

  const shown = heldRequest ?? (request?.status === 'pending' ? request : null);

  if (request === undefined && !shown) {
    return <ConsentCardSkeleton />;
  }

  if (!shown) {
    return (
      <ConsentMessage
        description="This connection request is no longer valid. Start again from your agent."
        testId="consent-invalid"
        title="Nothing to approve"
      />
    );
  }

  return (
    <ConsentForm
      onDecided={setDecided}
      onDeciding={(active) => setHeldRequest(active ? shown : null)}
      request={shown}
      requestId={requestId}
    />
  );
}

function ConsentFlow({ requestId }: { requestId: string }) {
  const [currentRequestId, setCurrentRequestId] = useState(requestId);

  if (!currentRequestId) {
    return <ConsentCodeEntry onFound={setCurrentRequestId} />;
  }

  return <ConsentRequest requestId={currentRequestId} />;
}

/**
 * Lets the signed-in user approve or deny an MCP client's access request,
 * asking for the device code first when no request id is given.
 */
export function ConsentCard({ requestId }: { requestId: string }) {
  // Keyed so a new request id in the URL never shows the previous request.
  return <ConsentFlow key={requestId} requestId={requestId} />;
}
