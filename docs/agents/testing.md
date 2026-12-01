# Testing

Add a test only if it would catch a real regression. A bug fix gets a test that fails without the fix.

## Pick the lowest layer that proves it

| What                   | Tool                                                |
| ---------------------- | --------------------------------------------------- |
| Pure logic             | Vitest (`*.test.ts`)                                |
| Convex functions       | `convex-test` (`convex/**/*.test.ts`, edge-runtime) |
| Interactive components | Vitest + RTL (happy-dom)                            |
| Critical journeys      | Playwright (`e2e/*.spec.ts`) on a seeded preview    |

`pnpm test` runs Vitest. E2E covers only sign-in, favorites, the admin transcript and summary flow, and search; never markup or page structure (heading order, JSON-LD shape).

## Rules

- Never read source or match code strings, snapshot markup, mock Convex or Next internals, test the framework, or duplicate another layer's coverage.
- Find elements by test ID or role, not copy. Check text only where the exact content matters.
- Tests are independent and deterministic and seed their own data.
- Don't test code with no logic. Prefer one unit test on a small function over several tests of the same rule.

## Analytics

Components that emit analytics get a component test that mocks `@/services/analytics` and asserts `track`'s call count, event name, and properties, using the shared helpers (create them with the first test). E2E covers workflows and data, not events.
