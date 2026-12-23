import { ConsentCard } from '@/features/mcp/components/consent-card';

interface ConnectContentProps {
  searchParams: Promise<{ request?: string | string[] }>;
}

export async function ConnectContent({ searchParams }: ConnectContentProps) {
  const { request } = await searchParams;

  // A repeated `request` param arrives as an array; treat it as absent.
  const requestId = typeof request === 'string' ? request : '';

  return <ConsentCard requestId={requestId} />;
}
