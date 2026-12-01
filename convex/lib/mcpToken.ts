const MCP_UNAUTHORIZED = {
  ok: false,
  retryAfter: 60_000,
} as const;

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(value)
  );

  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}

export async function mcpLimiterToken(secret?: string) {
  if (!secret) {
    return;
  }

  return await sha256Hex(`mcp-limiter:${secret}`);
}

export async function authorizeMcpLimiter(token: string, secret?: string) {
  const expected = await mcpLimiterToken(secret);

  if (!expected || token !== expected) {
    return MCP_UNAUTHORIZED;
  }
}
