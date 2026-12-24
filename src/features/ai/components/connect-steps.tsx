import type { ReactNode } from 'react';

import {
  CodeBlock,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { Link } from '@/components/ui/link';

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
    <div className="space-y-6">
      <CodeBlock
        code={mcpUrl}
        copyLabel="Copy the TREAD Talks address"
        copyTestId="copy-mcp-url"
      />
      <Tabs className="gap-4" defaultValue="claude">
        <TabsList activateOnFocus aria-label="Your AI app">
          <TabsTrigger value="claude">Claude</TabsTrigger>
          <TabsTrigger value="chatgpt">ChatGPT</TabsTrigger>
          <TabsTrigger value="cursor">Cursor</TabsTrigger>
        </TabsList>
        <TabsContent value="claude">
          <Steps note="Works on every plan. The Free plan allows one custom connector.">
            <li>
              Open{' '}
              <ExternalLink href="https://claude.ai/customize/connectors">
                Connectors
              </ExternalLink>{' '}
              and choose <strong>Add custom connector</strong>.
            </li>
            <li>Paste the address, continue, then add it.</li>
            <li>Start a chat and ask.</li>
          </Steps>
        </TabsContent>
        <TabsContent value="chatgpt">
          <Steps note="Needs a paid plan and the web app. On a work plan, an admin may need to add it.">
            <li>
              Open{' '}
              <ExternalLink href="https://chatgpt.com/plugins">
                Plugins
              </ExternalLink>
              , press the plus button and choose{' '}
              <strong>Add custom MCP server</strong>.
            </li>
            <li>
              Paste the address, pick{' '}
              <strong>OAuth or no authentication</strong> and create the plugin.
            </li>
            <li>
              Install it, then type <kbd>@</kbd> in a new chat to pick it.
            </li>
          </Steps>
        </TabsContent>
        <TabsContent className="space-y-4" value="cursor">
          <Steps>
            <li>
              Open <code>.cursor/mcp.json</code> in your project, or{' '}
              <code>~/.cursor/mcp.json</code> for every project.
            </li>
            <li>Paste this in, save, and ask.</li>
          </Steps>
          <CodeBlock code={cursorConfig} copyLabel="Copy the Cursor config" />
        </TabsContent>
      </Tabs>
    </div>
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

function Steps({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <div className="space-y-3">
      <ol className="list-decimal space-y-2 pl-5">{children}</ol>
      {!!note && <p className="text-muted-foreground text-sm">{note}</p>}
    </div>
  );
}
