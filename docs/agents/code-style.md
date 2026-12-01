# Code style

## Naming

Applies to `src/` and Convex internal helpers. Framework names stay (`generateMetadata`, `GET`, Convex registered `get*`/`list*`/`search*` and the mutation verbs in `convex/AGENTS.md`).

- `get*`: cheap sync read or computed value; never async or side effects
- `load*` / `fetch*`: async I/O reading content (`fetch*` for network)
- `resolve*`: returns a location, not contents
- `to*`: pure conversion (one thing reshaped)
- `build*`: assemble URL/path/id/config from parts
- `format*`: human-readable output
- `create*`: construct objects/handlers
- `is*` / `has*` / `can*`: booleans
- `normalize*` / `parse*`: clean or validate input
- `handle*` / `on*`: handlers
- Constants `SCREAMING_CASE`; types and components PascalCase; spell out abbreviations except `id`/`url`
- No aliases for old names
- Reuse or extend an existing function before adding a similar one. When two must coexist, name them by what they return plus a qualifier (`Published`, `ForAdmin`, `By<Key>`).

Quick test: a person reads it = `format*`; assembled from parts = `build*`; one thing reshaped = `to*`.

## Ordering

Alphabetize object keys, destructured props, and component prop lists. Group related items instead when alphabetical order hurts readability. (Import order is enforced by `pnpm style`.)

## Comments

JSDoc only when it adds context beyond the name (1-2 lines). Skip `@param`/`@returns` unless documenting non-obvious constraints, defaults, or side effects.

## React

React Compiler is on.

- No `React.memo()`, `useMemo()`, or `useCallback()`. Move genuinely expensive work (1000+ items, crypto) server-side instead.
- `ref` is a prop; no `React.forwardRef`.
- Import types from `react` (`import type { ReactNode } from 'react'`), not `React.ReactNode`.
- Name spread leftover props `delegated`, not `props` or `rest`.
