import { ConsentCard } from '@/features/mcp/components/consent-card';

interface ConnectContentProps {
  searchParams: Promise<{ request?: string }>;
}

export async function ConnectContent({ searchParams }: ConnectContentProps) {
  const { request } = await searchParams;

  return <ConsentCard requestId={request ?? ''} />;
}
