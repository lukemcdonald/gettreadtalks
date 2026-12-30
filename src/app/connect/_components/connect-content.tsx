import { ConsentCard } from '@/features/mcp/components/consent-card';

interface ConnectContentProps {
  searchParams: Promise<{ request?: string | string[] }>;
}

export async function ConnectContent({ searchParams }: ConnectContentProps) {
  const { request } = await searchParams;

  // A repeated `request` param arrives as an array; treat it as absent.
  const requestId = typeof request === 'string' ? request : '';

  // Keyed so a new request id in the URL resets the code entry flow.
  return <ConsentCard key={requestId} requestId={requestId} />;
}
