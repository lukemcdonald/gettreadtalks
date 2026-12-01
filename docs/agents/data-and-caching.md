# Rendering, data, and caching

## Rendering

Pages and layouts stay synchronous. Put `params`, `searchParams`, cookies, headers, and auth in small async children, each behind its own `<Suspense>` (separate boundaries for filters vs results; `fallback={null}` only for small pieces). No per-route `loading.tsx` on listings.

Auth via `AdminGate` / `UserGate`. Do not await `requireCurrentUser` / `requireAdminUser` in a layout.

Public listing and detail pages export `ensureStatic = 'shell'`. Use `Link` from `@/components/ui/link`, not `next/link`; keep the default hover prefetch (`prefetch="intent"`).

## Query and action files

Single-function files use a file-level directive:

| Directive              | Use case                   | Location   |
| ---------------------- | -------------------------- | ---------- |
| `'use cache'`          | Public queries (no auth)   | `queries/` |
| `'use cache: private'` | Auth-dependent queries     | `queries/` |
| `'use server'`         | Server Actions (mutations) | `actions/` |

Cached queries call `cacheLife()` and `cacheTag()`.

## Invalidation

Actions call `updateTag()` for read-your-writes. Use `revalidateTag()` for background or webhook invalidation where stale-while-revalidate is fine. Call `refresh()` only when `updateTag()` cannot cover the case.

## Errors

- Convex mutations from the client: `useMutation` from `@/hooks`; show failures with `formatErrorMessage`.
- Server Actions: see [forms.md](forms.md).
- User-facing UI never shows env var names, stack traces, raw internal `error.message`, or config details. Report them with `reportUnexpectedError` and show a plain message; keep details in development/console.
