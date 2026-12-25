import type { ReactNode } from 'react';

import {
  CodeBlock,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { Link } from '@/components/ui/link';

import { CopyLine } from './copy-line';

interface ConnectStepsProps {
  mcpUrl: string;
}

export function ConnectSteps({ mcpUrl }: ConnectStepsProps) {
  const cursorConfig = JSON.stringify(
    { mcpServers: { gettreadtalks: { url: mcpUrl } } },
    null,
    2
  );

  return (
    <Tabs className="gap-4" defaultValue="claude">
      <TabsList activateOnFocus aria-label="Your AI app">
        <TabsTrigger value="claude">Claude</TabsTrigger>
        <TabsTrigger value="chatgpt">ChatGPT</TabsTrigger>
        <TabsTrigger value="cursor">Cursor</TabsTrigger>
      </TabsList>
      <TabsContent value="claude">
        <Steps note="Works on every plan. The Free plan allows one custom connector.">
          <CopyAddressStep mcpUrl={mcpUrl} />
          <Step number={1}>
            Open{' '}
            <ExternalLink href="https://claude.ai/customize/connectors">
              Connectors
            </ExternalLink>{' '}
            and choose <strong>Add custom connector</strong>.
          </Step>
          <Step number={2}>Paste the address, continue, then add it.</Step>
          <Step number={3}>Start a chat and ask.</Step>
        </Steps>
      </TabsContent>
      <TabsContent value="chatgpt">
        <Steps note="Needs a paid plan and the web app. On a work plan, an admin may need to add it.">
          <CopyAddressStep mcpUrl={mcpUrl} />
          <Step number={1}>
            Open{' '}
            <ExternalLink href="https://chatgpt.com/plugins">
              Plugins
            </ExternalLink>
            , press the plus button and choose{' '}
            <strong>Add custom MCP server</strong>.
          </Step>
          <Step number={2}>
            Paste the address, pick <strong>OAuth or no authentication</strong>{' '}
            and create the plugin.
          </Step>
          <Step number={3}>
            Install it, then type <kbd>@</kbd> in a new chat to pick it.
          </Step>
        </Steps>
      </TabsContent>
      <TabsContent value="cursor">
        <Steps>
          <Step number={0}>
            <div className="space-y-3">
              <p>Copy this config.</p>
              <CodeBlock
                code={cursorConfig}
                copyLabel="Copy the Cursor config"
              />
            </div>
          </Step>
          <Step number={1}>
            Open <code>.cursor/mcp.json</code> in your project, or{' '}
            <code>~/.cursor/mcp.json</code> for every project.
          </Step>
          <Step number={2}>Paste it in and save.</Step>
          <Step number={3}>Start a chat and ask.</Step>
        </Steps>
      </TabsContent>
    </Tabs>
  );
}

function CopyAddressStep({ mcpUrl }: ConnectStepsProps) {
  return (
    <Step number={0}>
      <div className="-my-3">
        <CopyLine testId="copy-mcp-url" text={mcpUrl}>
          Copy <strong>{mcpUrl.replace('https://', '')}</strong>
        </CopyLine>
      </div>
    </Step>
  );
}

function ExternalLink({
  children,
  href,
}: {
  children: ReactNode;
  href: `https://${string}`;
}) {
  return (
    <Link
      className="underline underline-offset-4"
      href={href}
      prefetch={false}
      target="_blank"
    >
      {children}
    </Link>
  );
}

function Step({ children, number }: { children: ReactNode; number: number }) {
  return (
    <li className="flex gap-4 py-3">
      <span className="text-muted-foreground tabular-nums">{number}</span>
      <div className="min-w-0 grow">{children}</div>
    </li>
  );
}

function Steps({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <div className="space-y-3">
      <ol className="divide-y border-y" start={0}>
        {children}
      </ol>
      {!!note && <p className="text-muted-foreground text-sm">{note}</p>}
    </div>
  );
}
