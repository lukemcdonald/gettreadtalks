# Use Vitest globals in tests

Some landmines rules recognize `vi`, `it` and `describe` only as globals or as imports from `vitest`. Tests that import them from `@/test` skip those checks. Follow-up to #491.

## Requirements

- R1: tests use the Vitest functions as globals and never import them.
- R2: every other test tool comes from one file: `@/test` for the site, `convex/test.setup.ts` for Convex. `waitFor` is the exception: landmines recognizes it only from Testing Library.
- R3: lint rejects any other source, so the checks can't be skipped again.
- R4: every landmines error this uncovers is fixed in the test, not silenced.
- R5: no test is lost or weakened.

## Units

| Unit | Change | Proof |
| --- | --- | --- |
| U1 | Remove Vitest re-exports from the shared files, add global types, drop the imports | Typecheck, and the same number of passing tests |
| U2 | Record calls with plain functions in the WebMCP tool tests | Lint and those tests |
| U3 | Wait for the Segment requests themselves instead of polling in the MCP analytics tests | Lint and those tests |
| U5 | Await the work itself in the four tests that polled a spy through `waitFor` | Lint and those tests |
| U4 | `no-restricted-imports` for test files and the testing guide | A probe file with each banned import fails lint |

## Decisions

- KTD1: globals over importing from `vitest`. Both satisfy landmines, but globals leave one import line for test tools, and `vi.mock` works in any test.
- KTD2: a reference file adds the global types. Setting `types` in `tsconfig.json` would turn off the automatic `@types` packages.
- KTD3: Convex keeps its own shared file. `@/test` loads React and the UI, which made small Convex tests about four times slower.
- KTD4: no separate testing package. Only one app would use it.
