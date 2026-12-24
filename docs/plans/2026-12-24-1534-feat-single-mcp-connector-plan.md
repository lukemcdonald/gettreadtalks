---
title: One MCP Connector With Sign-In When Needed - Plan
type: feat
date: 2026-12-24
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# One MCP Connector With Sign-In When Needed - Plan

## Goal Capsule

- **Objective:** A person adds one TREAD Talks address to their AI app, searches talks right away, and is asked to sign in only when they use something that needs their account.
- **Means:** The site's existing `/mcp` route becomes the front door and forwards account tool calls and sign-in requests to Convex (KTD1).
- **Authority:** Linear VOLTA-669, then this plan, then repo conventions (`AGENTS.md`, `convex/AGENTS.md`).
- **Execution profile:** One pull request from `main`.
- **Stop conditions:** Stop if the forwarded sign-in responses cannot reach the client unchanged, or if a tokenless request can reach an account tool.

---

## Product Contract

### Summary

`https://www.gettreadtalks.com/mcp` lists the eight catalog tools and the seven account tools together. Catalog tools never need sign-in. An account tool answers with a sign-in challenge until the person approves. The `.convex.site` address is no longer advertised.

### Problem Frame

There are two connectors today. The account one shows the Convex deployment name, takes slugs that only the other connector can look up, and hides tools the person has not approved. Claude's Free plan allows one custom connector.

### Requirements

**One connector**

- R1. Without a token, a client can connect, list all 15 tools, and use the eight catalog tools.
- R2. An account tool called without a valid token gets HTTP 401 with a `WWW-Authenticate` header naming discovery documents on the same site.
- R3. With a valid token, account tools behave as they do now, including the admin check on `create_talk`.
- R4. The tool list shows every account tool whatever the connection has approved, and calling an unapproved one returns the existing 403 `insufficient_scope` response.
- R5. Sign-in, refresh, revoke and the device flow all work through the site's address.

**Safety**

- R6. A token issued for the old address is refused.
- R7. Only the token and the headers Convex reads go to it (KTD8); site cookies, `Origin` and client IP headers do not.
- R8. Forwarded tool calls and sign-in requests count against the per-IP limit.

**Setup page**

- R9. `/ai` shows one address and says when sign-in happens.

**Permission**

- R10. The admin draft permission is `content:write`, described as creating and editing draft content for admins only.

### Key Decisions

- **One connector, not two.** Governs R1, R9. (session-settled: user-directed — chosen over a second address for account tools: Luke wants the standard pattern without over-engineering.)
- **`content:write` replaces `talks:write`.** Governs R10. (session-settled: user-approved — chosen over keeping `talks:write`: later draft tools need no new approval.)

### Acceptance Examples

- AE1. Covers R1. `search_talks` with no `Authorization` header returns talks.
- AE2. Covers R2. `list_my_favorites` with no header returns 401, and the header names `https://www.gettreadtalks.com/.well-known/oauth-protected-resource/mcp`.
- AE3. Covers R4. A connection approved for `favorites:read` still sees `favorite_talk`, and calling it returns 403.

### Scope Boundaries

- New tools, a plugin (VOLTA-389), a directory listing, and changing the rate limit numbers (VOLTA-596).
- Keeping old account connections alive. The only real user is Luke, who signs in once more.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **Next.js is the front door; Convex still runs account tools.** The Convex component refuses every tokenless request and checks tokens only inside Convex, while the catalog relies on Next.js caching. Moving either side would be a rewrite.
- KTD2. **Forward by tool name, with or without a token.** A `tools/call` for an account tool goes to Convex as sent, so Convex's own 401 and 403 challenges are the only ones and cannot drift. Everything else stays in Next.js.
- KTD3. **One shared definition of the account tools.** Name, description, arguments, result, permission and annotations live in `convex/model/users/mcp/tools.ts`. `convex/mcp.ts` adds handlers, and the Next.js server lists the same definitions using the component's exported `toJsonSchema`.
- KTD4. **Route handlers, not `rewrites`, for the sign-in paths.** A rewrite would send the visitor's site cookies to Convex. A handler forwards a short header list (R7), applies the limit (R8), and is unit testable.
- KTD5. **Set the component's `siteUrl` to `getSiteUrl()`.** Tokens and discovery documents then name the site address. `CONVEX_SITE_URL` stays as is because Convex Auth uses it as its token issuer.
- KTD6. **The sign-in challenge asks for all permissions at once,** as it does now. Claude's prompt for adding a permission later has open bug reports, so asking for less first would strand people.
- KTD7. **`GET /mcp` from an agent that is not opening an event stream returns Convex's plain-text guide,** which now names the site address. This keeps the device flow usable by agents that can only make web requests.

- KTD8. **Forward a fixed header list to a fixed origin.** The list is `Authorization`, `Content-Type`, `Accept`, `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name`. `Origin` is left out because the component refuses any it does not know, and no cookie is forwarded that a cross-site page could abuse. The Convex origin is derived from `NEXT_PUBLIC_CONVEX_URL`, including the local port pair, and never from the request.
- KTD9. **Rebuild the returned response.** `fetch` already decompresses bodies, so drop `Content-Encoding`, `Content-Length` and `Transfer-Encoding` before returning it.

### High-Level Technical Design

```mermaid
flowchart LR
  C[AI app] -->|POST /mcp| L[Rate limit]
  L --> Q{Account tool call?}
  Q -->|no| N[Next.js catalog server and full tool list]
  Q -->|yes| F[Forward chosen headers]
  C -->|/mcp/oauth/* and /.well-known/*| L2[Rate limit sign-in only] --> F
  F --> X[Convex: tokens, permissions, account tools]
```

### Assumptions

- The production Convex `SITE_URL` is exactly `https://www.gettreadtalks.com`. If it lacks `www`, tokens would name the wrong address. Check the discovery document after deploy.
- A JSON-RPC batch that includes an account tool goes to Convex whole. Batching exists only in the 2025-03-26 protocol version, and catalog calls inside such a batch return "Unknown tool".

### Risks

- Between the Convex and site deploys, discovery may name the new address for a short time before the site serves it. Production has one real user, so no staged rollout.
- Claude may ask for sign-in when the connector is added because discovery documents exist. Its docs show the same setup working without that; confirm in a real chat.

---

## Implementation Units

### U1. Share account tool definitions

- **Goal:** One source for the account tools, and the new permission name.
- **Requirements:** R3, R4, R10
- **Files:** `convex/model/users/mcp/tools.ts`, `convex/mcp.ts`, `convex/mcp.test.ts`
- **Approach:** KTD3, KTD5. Move everything but handlers. Drop the "reconnect" advice from `instructions`, which now reaches agents only through the plain-text guide.
- **Test scenarios:** Existing endpoint tests pass with the new permission name. The 401 header names the site address. A key issued for another address is refused.
- **Verification:** `convex/mcp.test.ts` passes, including the component `lint()`.

### U2. Forward account calls and sign-in

- **Goal:** The site answers for the whole connector.
- **Requirements:** R1, R2, R4, R5, R7, R8
- **Dependencies:** U1
- **Files:** `src/features/mcp/tools.ts`, `src/features/mcp/tools.test.ts`, `src/features/mcp/account.ts`, `src/features/mcp/account.test.ts`, `src/features/mcp/consume-rate-limit.ts`, `src/app/mcp/route.ts`, `src/app/mcp/oauth/[endpoint]/route.ts`, `src/app/.well-known/oauth-protected-resource/[[...path]]/route.ts`, `src/app/.well-known/oauth-authorization-server/route.ts`
- **Approach:** KTD2, KTD4, KTD7, KTD8, KTD9. Pass redirects through without following them. Rewrite the Next.js server instructions, which call the connector read-only today. Answer `OPTIONS` on every new route with the existing CORS headers, and add `Mcp-Method` and `Mcp-Name` to them.
- **Test scenarios:**
  - AE1 and AE3's listing: the full list has 15 tools, and a catalog call never reaches Convex.
  - AE2: a tokenless account call is forwarded, and its 401 and header come back.
  - A forwarded call carries the token and MCP headers but no cookie or IP header.
  - A redirect from the authorize endpoint is returned, not followed.
  - A compressed response from Convex reaches the client readable, without a stale encoding header.
  - An unknown sign-in path is refused without a request to Convex.
  - A limited request is refused before anything is forwarded.
- **Verification:** The new tests pass, and a local run against a stub shows the same responses.

### U3. One address on `/ai`

- **Goal:** Setup is one step.
- **Requirements:** R9
- **Dependencies:** U2
- **Files:** `src/app/ai/page.tsx`, `e2e/mcp.spec.ts`
- **Test scenarios:** The end-to-end spec lists account tools, and gets a 401 whose discovery document loads from the same site.
- **Verification:** The page renders with one copyable address.

---

## Verification Contract

| Check | Proves |
| --- | --- |
| `pnpm exec vitest run convex/mcp.test.ts src/features/mcp` | U1, U2 |
| `pnpm test`, `pnpm check`, `pnpm typecheck` | No regressions |
| `pnpm exec fallow audit --base origin/main` | No dead or duplicate code |
| `pnpm build` and `next start` against a stub Convex site | Routes resolve and pass responses through |

After deploy: the discovery document names the `www` address, and a real Claude chat searches without sign-in, then signs in when asked for favorites.

---

## Definition of Done

- Every check above passes, and AE1 to AE3 are covered by tests.
- The pull request states the one-time sign-in and what needs checking after deploy.
- No code for the old address or discarded approaches remains.
