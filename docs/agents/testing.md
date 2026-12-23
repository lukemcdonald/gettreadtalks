# Testing

Add a test only if it would catch a real regression. A bug fix gets a test that fails without the fix.

Use the lowest layer that proves it: pure logic, then `convex-test`, then component tests, then Playwright. Add new E2E specs only for critical flows (sign-in, favorites, the admin transcript and summary flow, search); never for markup or page structure (heading order, JSON-LD shape).

## Rules

- Never read source or match code strings, snapshot markup, test the framework, or duplicate another layer's coverage.
- Find elements by test ID or role, not copy. Check text only where the exact content matters.
- Tests are independent and deterministic and seed their own data.
- Don't test code with no logic. Prefer one unit test on a small function over several tests of the same rule.
- Every assertion runs on every pass: no `expect` behind an `if`, a `catch`, or an early return. Put expected values in the `it.each` table.
- No retries or raised timeouts. A test that passes on rerun is a flake to fix.

## Seams

Tests run the real code. Don't replace a module, global, or imported object with a fake. Observation spies and `vi.fn()` with no implementation are fine.

- **Network:** fake HTTP with MSW. Add handlers with `server.use()` from `@/test/msw`; Convex tests use the helpers in `convex/test.msw.ts`. A request with no handler fails the test.
- **Server actions and Convex hooks:** the component takes them as props, and a thin container passes the real ones. Tests render the presentational part and pass plain functions.
- **Navigation:** `render()` from `@/test` supplies Next's real router contexts. Pass `pathname`, `searchParams`, or `params`, and assert on the returned `router`.
- **Config:** set stable values in the Vitest project `env` and override per test with `vi.stubEnv`. Read env at call time, not at module load.

## Analytics

Components that emit analytics get a component test that asserts `track`'s call count, event name, and properties with the shared helpers in `@/test`. The component setup mocks `@/services/analytics` in spy mode, so the real `track` runs. Server-side tracking tests enable Segment with `vi.stubEnv` and check the request through MSW. E2E covers workflows and data, not events.
