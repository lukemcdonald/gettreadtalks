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

function isEqualInConstantTime(left: string, right: string) {
  if (left.length !== right.length) {
    return false;
  }

  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    const leftCode = left.codePointAt(index) ?? 0;
    const rightCode = right.codePointAt(index) ?? 0;
    // oxlint-disable-next-line no-bitwise -- XOR keeps the loop free of early exits
    difference |= leftCode ^ rightCode;
  }

  return difference === 0;
}

export async function mcpLimiterToken(secret?: string) {
  if (!secret) {
    return;
  }

  return await sha256Hex(`mcp-limiter:${secret}`);
}

export async function authorizeMcpLimiter(token: string, secret?: string) {
  const expected = await mcpLimiterToken(secret);

  if (!expected || !isEqualInConstantTime(token, expected)) {
    return MCP_UNAUTHORIZED;
  }
}
