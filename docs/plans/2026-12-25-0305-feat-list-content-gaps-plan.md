---
title: List Talks That Need Work From an AI Chat - Plan
type: feat
date: 2026-12-25
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# List Talks That Need Work From an AI Chat - Plan

## Goal Capsule

- **Objective:** An admin asks an AI chat which talks still need work and gets a correct list, with the reason and an edit link for each talk.
- **Means:** One new read-only MCP tool, `list_content_gaps` (KTD1).
- **Authority:** Linear VOLTA-673 and the decisions recorded here, then repo conventions (`AGENTS.md`, `convex/_generated/ai/guidelines.md`).
- **Execution profile:** One pull request from `main`.
- **Stop conditions:** Stop if the output of `get_draft_talk` would have to change, or if a non-admin can reach any of the new data.

---

## Product Contract

### Summary

`list_content_gaps` lists drafts and published talks that need work, in pages, and says what each one is missing and why. Given one talk, it returns the same status for that talk. It never starts work, spends credits or changes content.

### Problem Frame

On Dec 24, 2026, Luke asked a chat which recent talks had no transcript, summary or study. The connector could only return summary text for published talks, one lookup at a time, and could not say why a summary was blank. `get_draft_talk` refuses published talks and needs an ID or edit link, so a new chat cannot find existing drafts.

### Requirements

**The list**

- R1. An admin can list drafts and published talks together, or either one alone.
- R2. The list can be narrowed to talks missing any of the chosen items: transcript, summary, study, topics, scripture.
- R3. With no missing filter, published talks appear only when something is missing. Drafts always appear, because an unpublished talk still needs work and a new chat must be able to find it.
- R4. Drafts come first, newest created first. Published talks follow, newest publish date first.
- R5. When there may be more talks to check, the reply says it is incomplete and how to continue, including when a page has no rows.

**What counts as missing**

- R6. A transcript, summary or study is missing until it is saved, whatever state its generation is in.
- R7. Topics are missing when a talk has none, or only `uncategorized`.
- R8. Scripture is missing when it is blank on a sermon or on a talk with no format. Other formats are never flagged.

**The reason**

- R9. The transcript, summary and study each report one state: `saved`, `missing`, `working`, `stalled`, `needs_review`, `failed`, `needs_admin` or `not_possible`, with a message when there is a reason to pass on.
- R10. States agree with the talk editor, except in the three cases in KTD4.
- R11. Work with no progress for 15 minutes is `stalled`, by the same clock `get_draft_talk` uses.

**One talk**

- R12. The tool accepts one talk by talk ID, edit link or public link, and returns its status even when nothing is missing.
- R13. Every row carries the talk ID and edit link, so a chat can continue a draft with `get_draft_talk` and `update_draft_talk`.

**Access**

- R14. Only admins with the `content:write` permission can use the tool. Everyone else is refused, and the public catalog tools are unchanged.
- R15. The output and behavior of `get_draft_talk` do not change.

### Key Decisions

- **One tool lists talks and checks a single talk.** Governs R12, R15. (session-settled: user-directed — chosen over extending `get_draft_talk` or adding two tools: it adds one tool and leaves the `create_talk` follow-up alone.)
- **`uncategorized` counts as missing topics.** Governs R7. (session-settled: user-directed — chosen over counting only empty topics: the topic says nothing about the talk.)
- **Blank scripture is a gap only for sermons and talks with no format.** Governs R8. (session-settled: user-directed — chosen over every format: debates and testimonies may have no main passage.)
- **Missing means not saved, and a saved study is not flagged for review.** Governs R6, R9. (session-settled: user-approved — chosen over tracking unreviewed AI text: Luke left the call to our judgment, and the editor also shows these as saved.)
- **Stalled work is reported as stalled, and the editor is left alone.** Governs R10, R11. (session-settled: user-approved — chosen over matching the editor's endless "Generating": dead work should not look alive.)
- **Drafts first, then published.** Governs R4. (session-settled: user-approved — chosen over one date order: most drafts have no publish date.)

### Acceptance Examples

- AE1. Covers R2, R6. Asked for talks missing a summary, the list includes one whose summary failed (with the reason) and one with a leftover draft awaiting review.
- AE2. Covers R3. A complete draft appears in a list of drafts, and does not appear when filtered to missing a study.
- AE3. Covers R5. Thirty talks match. The first reply has 25 rows, a cursor, and a notice that the list is incomplete. The second has five rows and neither.
- AE4. Covers R7. A talk with `uncategorized` and `hope` is not missing topics.
- AE5. Covers R12. A complete published talk's public link returns one row with an empty `missing` list.

### Scope Boundaries

- Changing the site's own pages, publishing, and editing published talks.
- Considered and not built:
  - **Flagging AI text nobody has edited.** The editor treats it as saved. Reconsider if Luke wants a review queue.
  - **Totals.** They would need a full scan each time. Reconsider if a chat is often asked "how many".
  - **A reason for text cleared by hand.** It reads `missing`, which is true. Reconsider if this comes up in use.
  - **A longer limit for slow transcript jobs.** A job the service delays past 15 minutes reads `stalled`, as in `get_draft_talk`. Changing the clock would change that tool.

#### Deferred to Follow-Up Work

- Starting or retrying missing work from a chat. It spends credits and needs its own confirmation.
- Generate discards old text left in `draftSummary` (`convex/model/talks/summaryGenerate.ts`, `convex/model/talks/autoDraft.ts`). This bug predates the ticket.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **Add the tool beside the other account tools.** Its definition goes in `convex/model/users/mcp/tools.ts`, so the site lists it and forwards it to Convex with no routing change. It reuses `content:write`, so nobody approves the connector again.
- KTD2. **Page inside Convex, one status at a time.** An internal query reads one page of one status, computes each row, and returns the matching rows with the native Convex cursor. The tool handler repeats it with `loadFullPage` from `convex/lib/utils.ts` until it has 25 rows or reaches that helper's 50-read limit, then moves from drafts to published. A reply without any rows would take more than 1,250 checked talks of one status, so no test seeds that case; the notice depends only on the cursor. A cursor that marks a position cannot skip talks when gaps are fixed between pages, which an offset would.
- KTD3. **The tool's cursor carries the status and the Convex cursor.** A cursor whose status contradicts the `status` argument, or that has no known status, is refused with a plain message.
- KTD4. **Compute states from `getTalkGenerationStatus`, with a new mapping.** `STEP_STATES` in `drafts.ts` cannot be reused because it merges states R9 keeps apart. The table below is the mapping. It departs from the editor in three cases: stalled work (R11), a step queued behind the one now running, and a legacy study row with `status: 'draft'`, which the public site hides although the editor says "Saved".
- KTD5. **Decide "missing" from saved fields, not from the state.** `generating` hides saved text in the shared status, so the two can differ for a moment.
- KTD6. **Read the raw talk.** `enrichWithSpeaker` and the helpers built on it strip `draftSummary`, `draftStudy` and `detailSuggestions`, which would turn failures into `missing`. Use `enrichWithTopics` and read the speaker directly.
- KTD7. **Add a `by_status` index to `talks`.** `by_status_and_publishedAt` puts unpublished talks ahead of newer drafts because they keep their old date. The new index orders drafts by creation time, as R4 requires. Published talks keep the existing index.
- KTD8. **Keep `uncategorized` as one named constant.** The live topic's slug was confirmed on Dec 25, 2026. Renaming that topic changes its slug and would end the rule.

### States

| Shared stage | State | Note |
| --- | --- | --- |
| `ready`, `saved` | `saved` | Legacy hidden study: `needs_review` |
| `draft` | `needs_review` | Older summaries only; nothing writes this today |
| `fetching`, `generating` | `working` | `stalled` after 15 minutes, or `saved` if text is already saved |
| `waiting` on a transcript | `needs_admin` | The cost needs confirming |
| `waiting` on a study | `working` | Queued behind the summary; `stalled` when that has stalled |
| `failed`, `off` | `failed` | Passes on the stored message |
| `unavailable` | `not_possible` |  |
| `missing` | `missing` | `working` when a live run has yet to reach this step |

A run is live when the latest fetch belongs to the talk's current run and has not stalled. While its transcript is being fetched, an unsaved summary and study are both `working`, even if an older failure is stored. While its summary is being written, so is an unsaved study. Between steps, `isBetweenSteps` in `drafts.ts` already answers this for steps that read `missing`.

### High-Level Technical Design

```mermaid
flowchart TB
  A[list_content_gaps] --> B{talk given?}
  B -->|yes| C[Query: find the talk by ID, edit link or public link] --> R[Build one row]
  B -->|no| D[Read the status and position from the cursor]
  D --> E[Query: one page of one status, matching rows only]
  E --> F{25 rows, or out of reads?}
  F -->|no, this status has more| E
  F -->|no, drafts are done| G[Move to published] --> E
  F -->|yes, or both done| H[Rows, next cursor, notice]
```

### Risks

- **Read volume.** Each talk checked reads its latest fetch, its study, its topics and its speaker. Pages of at most 25 talks per query keep this small. Study text is the only sizable read; transcript text is never read.
- **Separate snapshots.** Each query sees the data as it is then. A draft published partway through a sweep can appear twice, so the description tells the chat to match on talk ID.

---

## Implementation Units

### U1. Share the stage loading and the 15-minute rule

- **Goal:** `get_draft_talk` and the new tool read stages and age work through the same code.
- **Requirements:** R10, R11, R15
- **Dependencies:** None
- **Files:** `convex/model/users/mcp/drafts.ts`, `convex/mcpDrafts.test.ts` (existing coverage)
- **Approach:** Extract three helpers that `loadTalkDraftProgress` and `loadDraft` then call:
  1. Find a talk by ID or edit link, without the draft-only refusal.
  2. Load a talk's latest fetch, study and stages.
  3. Decide whether a fetch is older than the limit.
- **Test scenarios:** Test expectation: none -- behavior does not change, and `convex/mcpDrafts.test.ts` must pass unedited.
- **Verification:** The existing draft tests pass with no edits.

### U2. Work out one talk's gaps

- **Goal:** One function turns a talk into the row the tool returns.
- **Requirements:** R6, R7, R8, R9, R10, R11, R13
- **Dependencies:** U1
- **Files:** `convex/model/users/mcp/gaps.ts` (new), `convex/model/users/mcp/validators.ts`, `convex/mcpGaps.test.ts` (new)
- **Approach:** KTD4, KTD5, KTD6, KTD8. A row holds the talk ID, title, speaker name, format, status, edit link, public link (null for a draft), the `missing` list, and a state and message for each of the three generated items.
- **Test scenarios** (through the tool, seeding real rows):
  - Each row of the States table gives its state, and its message when it has one.
  - A transcript fetch pending for 20 minutes is `stalled`; at 5 minutes it is `working`.
  - In a live run whose transcript is being fetched, the unsaved summary and study are `working`. After a transcript-only retry they stay `missing`.
  - A study with an old failure is `working` while the run writes the summary.
  - A stalled `pending` marker on a talk with a saved summary is `saved`, and the summary is not in `missing`.
  - A hidden legacy study is `needs_review` and in `missing`.
  - Covers AE4. `uncategorized` alone is missing topics; with `hope` it is not.
  - Blank scripture is missing for a sermon and for no format, and not for a debate. Whitespace counts as blank.
- **Verification:** The tests fail if any mapping row is changed.

### U3. List, page and look up

- **Goal:** The tool answers from a real MCP call.
- **Requirements:** R1, R2, R3, R4, R5, R12, R13, R14
- **Dependencies:** U2
- **Files:** `convex/model/talks/schema.ts`, `convex/model/users/mcp/gaps.ts`, `convex/model/users/mcp/queries.ts`, `convex/model/users/mcp/validators.ts`, `convex/model/users/mcp/tools.ts`, `convex/mcp.ts`, `convex/mcpGaps.test.ts`
- **Approach:** KTD1, KTD2, KTD3, KTD7. Arguments are `status`, `missing` (several values, any match), `cursor` and `talk`; `talk` takes precedence over the others. The result is `talks`, `continueCursor` and `notice`. Both queries call `requireAdminForMcp` before reading anything. A public link is matched by its speaker and talk slugs.
- **Test scenarios:**
  - Drafts come before published talks, and an unpublished talk with an old date does not jump ahead of a newer draft.
  - Each `missing` value returns the right talks among both drafts and published, and two values return talks missing either.
  - Covers AE1 and AE2.
  - Following cursors through more than one page of drafts and published returns every matching talk once.
  - Covers AE3.
  - Saving a listed talk's gap between two pages does not make the next page skip a talk.
  - A cursor from a draft list used with `status: published` is refused, and so is a made-up cursor.
  - Covers AE5. The talk ID, edit link and public link of one talk return the same row. An unknown talk is refused with advice.
  - A signed-in user who is not an admin is refused, an admin without `content:write` gets 403, and a call with no token gets 401.
- **Verification:** Every scenario passes through the HTTP endpoint in `convex-test`.

### U4. Tell chats about the tool

- **Goal:** A chat picks the right tool and reads the result correctly.
- **Requirements:** R5, R13, R14
- **Dependencies:** U3
- **Files:** `convex/model/users/mcp/tools.ts`, `convex/model/users/mcp/helpers.ts`, `convex/mcp.ts`, `convex/mcp.test.ts`, `src/features/mcp/tools.ts`, `src/features/mcp/tools.test.ts`, `e2e/mcp.spec.ts`
- **Approach:**
  1. Describe the filters, the states, the notice, and what to do next: `get_draft_talk` for a draft, the edit link for everything else.
  2. Say that `get_draft_talk` words some states differently: a drafted summary is `done` there, and an unsupported link is `failed`.
  3. Name the tool in both copies of the server instructions.
  4. Reword the permission text and the admin refusal, which mention only drafts, so they are true for published talks too.
  5. Add the tool to the exact lists in the tests, including the component lint's shared-permission warning.
- **Test scenarios:** The signed-out tool list includes `list_content_gaps`. The lint test names both read tools that share the permission.
- **Verification:** The tool list and lint tests pass.

---

## Verification Contract

| Check | Proves |
| --- | --- |
| `pnpm exec vitest run convex/mcpGaps.test.ts convex/mcpDrafts.test.ts convex/mcp.test.ts src/features/mcp` | U1 to U4 |
| `pnpm test`, `pnpm check`, `pnpm typecheck` | No regressions |
| `pnpm exec fallow audit --base origin/main` | No dead or duplicate code |

After deploy, in a real chat: ask which published talks are missing a summary and compare with the five in the ticket, ask why one is missing, and open a draft found through the list. Those five may have changed since Dec 24.

---

## Definition of Done

- Every check above passes, and AE1 to AE5 are covered by tests.
- `convex/mcpDrafts.test.ts` passes unedited.
- The pull request says what to check after deploy.
- No code from discarded approaches remains.
