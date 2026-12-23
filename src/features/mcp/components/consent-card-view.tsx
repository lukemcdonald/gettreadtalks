'use client';

import type { api } from '@/convex/_generated/api';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';
import type { FormEvent, ReactNode } from 'react';

import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleXIcon,
  EyeIcon,
  PencilIcon,
} from 'lucide-react';
import { useId, useState } from 'react';

import {
  Alert,
  AlertDescription,
  Badge,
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
import { reportUnexpectedError } from '@/services/errors/user-facing';

type AuthRequest = NonNullable<
  FunctionReturnType<typeof api.mcp.getAuthRequest>
>;

type Authorize = (
  args: FunctionArgs<typeof api.mcp.authorize>
) => Promise<FunctionReturnType<typeof api.mcp.authorize>>;

type FindAuthRequest = (
  args: FunctionArgs<typeof api.mcp.findAuthRequest>
) => Promise<FunctionReturnType<typeof api.mcp.findAuthRequest>>;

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
    <Card className="w-full max-w-lg" data-testid="consent-loading">
      <CardHeader>
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-full" />
      </CardHeader>
      <CardPanel className="space-y-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-2/3" />
      </CardPanel>
      <CardFooter className="grid grid-cols-2 gap-2">
        <Skeleton className="h-9" />
        <Skeleton className="h-9" />
      </CardFooter>
    </Card>
  );
}

function ConsentMessage({
  description,
  icon,
  testId,
  title,
}: {
  description: string;
  icon?: ReactNode;
  testId: string;
  title: string;
}) {
  return (
    <Card className="w-full max-w-lg" data-testid={testId}>
      <CardPanel className="flex flex-col items-center gap-3 py-10 text-center">
        {icon}
        <CardTitle render={<h2>{title}</h2>} />
        <CardDescription>{description}</CardDescription>
        <Link
          className="text-muted-foreground text-sm hover:underline"
          href="/"
        >
          Back to TREAD Talks
        </Link>
      </CardPanel>
    </Card>
  );
}

function ConsentForm({
  authorize,
  navigate,
  onDecided,
  onDeciding,
  request,
  requestId,
}: {
  authorize: Authorize;
  navigate: (url: string) => void;
  onDecided: (decision: Decision) => void;
  onDeciding: (active: boolean) => void;
  request: AuthRequest;
  requestId: string;
}) {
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
        navigate(redirectUrl);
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
      <CardHeader data-testid="consent-client-name">
        <CardTitle render={<h2>{clientName} wants to connect</h2>} />
        <CardDescription className="flex flex-wrap items-center gap-2">
          to your {request.serverName}
          <Badge size="sm" variant="outline">
            Agent name not verified
          </Badge>
        </CardDescription>
      </CardHeader>
      <CardPanel className="space-y-5">
        <ul className="space-y-2 text-sm">
          {request.scopes.map((scope) => {
            const ScopeIcon = scope.name.endsWith(':write')
              ? PencilIcon
              : EyeIcon;

            return (
              <li className="flex items-center gap-3" key={scope.name}>
                <ScopeIcon className="text-muted-foreground size-4 shrink-0" />
                {scope.description}
              </li>
            );
          })}
        </ul>
        {isDevice && (
          <div className="space-y-3">
            <p className="text-muted-foreground text-sm">
              Only continue if you started this from your own agent and it shows
              this code.
            </p>
            <p className="bg-muted rounded-lg py-3 text-center text-2xl font-semibold tracking-widest">
              {request.userCode}
            </p>
            <Label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={codeConfirmed}
                onCheckedChange={(checked) => setCodeConfirmed(checked)}
              />
              The code matches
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
      <CardFooter className="flex-col items-stretch gap-3">
        <div className="grid grid-cols-2 gap-2">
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
        </div>
        {request.redirectUri && (
          <p className="text-muted-foreground text-center text-xs">
            Then you go to{' '}
            <span className="text-foreground font-medium">
              {formatRedirectTarget(request.redirectUri)}
            </span>
          </p>
        )}
      </CardFooter>
    </Card>
  );
}

/**
 * Asks for the code a device-flow agent shows when the page opens without a
 * request id, as it does from the bare verification link.
 */
function ConsentCodeEntry({
  findAuthRequest,
  onFound,
}: {
  findAuthRequest: FindAuthRequest;
  onFound: (requestId: string) => void;
}) {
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
          <CardTitle render={<h2>Enter your code</h2>} />
          <CardDescription>
            Type the code your agent shows. Only continue if you started this
            from your own agent.
          </CardDescription>
        </CardHeader>
        <CardPanel className="space-y-2">
          <Label htmlFor={inputId}>Code</Label>
          <Input
            autoComplete="off"
            className="text-center text-lg font-semibold tracking-widest uppercase"
            id={inputId}
            placeholder="XXXX-XXXX"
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
        <CardFooter className="flex-col items-stretch">
          <Button loading={searching} type="submit">
            Continue
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

function ConsentRequest({
  authorize,
  navigate,
  request,
  requestId,
}: {
  authorize: Authorize;
  navigate: (url: string) => void;
  request: AuthRequest | null | undefined;
  requestId: string;
}) {
  const [decided, setDecided] = useState<Decision | null>(null);
  // Held while a decision is in flight, so the live status flipping away
  // from pending does not swap the form for the invalid message.
  const [heldRequest, setHeldRequest] = useState<AuthRequest | null>(null);

  if (decided) {
    return (
      <ConsentMessage
        description="You can close this tab and go back to your agent."
        icon={
          decided === 'allow' ? (
            <CircleCheckIcon className="text-success size-10" />
          ) : (
            <CircleXIcon className="text-muted-foreground size-10" />
          )
        }
        testId="consent-done"
        title={decided === 'allow' ? "You're connected" : 'Access denied'}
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
      authorize={authorize}
      navigate={navigate}
      onDecided={setDecided}
      onDeciding={(active) => setHeldRequest(active ? shown : null)}
      request={shown}
      requestId={requestId}
    />
  );
}

interface ConsentCardViewProps {
  authorize: Authorize;
  findAuthRequest: FindAuthRequest;
  navigate: (url: string) => void;
  onRequestIdChange: (requestId: string) => void;
  /** The live request for `requestId`: `undefined` while loading, `null` when unknown. */
  request: AuthRequest | null | undefined;
  requestId: string;
}

/**
 * Lets the signed-in user approve or deny an MCP client's access request,
 * asking for the device code first when no request id is given.
 */
export function ConsentCardView({
  authorize,
  findAuthRequest,
  navigate,
  onRequestIdChange,
  request,
  requestId,
}: ConsentCardViewProps) {
  if (!requestId) {
    return (
      <ConsentCodeEntry
        findAuthRequest={findAuthRequest}
        onFound={onRequestIdChange}
      />
    );
  }

  // Keyed so a new request id never shows the previous request's decision.
  return (
    <ConsentRequest
      authorize={authorize}
      key={requestId}
      navigate={navigate}
      request={request}
      requestId={requestId}
    />
  );
}
