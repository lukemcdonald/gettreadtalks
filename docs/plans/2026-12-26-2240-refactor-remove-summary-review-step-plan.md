---
title: Remove the Summary Review Step - Plan
type: refactor
date: 2026-12-26
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Remove the Summary Review Step - Plan

## Goal Capsule

- **Objective:** An admin never sees a summary that looks finished but is hidden from the site, and never loses one by pressing Generate once the waiting ones are saved.
- **Means:** Move leftover text out of `talks.draftSummary` with a script run by hand, and stop reading that field as summary text (KTD1, KTD2).
- **Authority:** Luke's choice to remove the old review step, then Linear VOLTA-676, then repo conventions (`AGENTS.md`, `convex/AGENTS.md`, `docs/agents/testing.md`).
- **Execution profile:** One pull request from `main`. Running the script in production is a separate step after the merge.
- **Stop conditions:** Stop if the change needs a new required function argument or removes a stored field.

## Product Contract

### Summary

Summaries lose their "Draft" status. A summary is either saved on the talk or not there. The few that still wait for review are saved to their talks once Luke has seen the list.

### Problem Frame

Generated summaries used to wait in `draftSummary` until an admin saved them. New ones save straight to the talk, but older ones still wait. The editor loads that text as if it were saved, so Save skips it and still reports success. Generate treats it as an existing summary, skips the step and deletes it (VOLTA-676).

A check of every published talk on 2026-12-26 found two: "Radical Effects of the Resurrection" and "The Grace of God (Sola Gratia)". Draft talks were only partly checked. The check cannot see a waiting summary on a talk that also has a saved one.

### Requirements

**Status and editor**

- R1. A summary never shows the "Draft" status, and the editor never offers "Review" for one.
- R2. The Summary box shows only the summary saved on the talk.
- R3. "Generating", "Failed" and "Off" keep working, including their messages.
- R4. Generate writes a summary when the talk has none saved, and keeps a saved one. As today, it also leaves a summary alone once an admin has edited or cleared it.

**Waiting summaries**

- R5. A script lists every waiting summary with its full text, and changes nothing unless given talks.
- R6. It saves the waiting summary of each talk it is given, and is safe to repeat.
- R7. It never replaces a saved summary. It lists those talks so Luke can decide.
- R8. Nothing goes live before Luke has seen the list.

### Scope Boundaries

- `draftSummary` stays in the schema. It holds the "pending" marker and failure messages.
- Studies keep their own status, including `needs_review` for older ones in AI chat.
- Considered and not built: keeping the old review step and fixing Save. Nothing creates waiting summaries any more.
- Deferred to Follow-Up Work: deleting the script once it has run in production.

## Planning Contract

### Key Technical Decisions

- KTD1. **One internal mutation, a dry run by default.** `saveWaitingSummaries` takes optional `talkIds`. Without them it only lists. It reads the whole talks table in one transaction, which is fine for a few hundred small documents. Naming the talks means only entries Luke has read can go live.
- KTD2. **Text that is not a known marker is ignored, not shown.** `getTalkDraftStep` treats it as no draft. Until the script runs, those talks read "None" and their text stays stored.
- KTD3. **The script leaves the edit and generator fields alone.** Nobody edited the text, and the model that wrote it is not recorded.
- KTD4. **The dry run returns the text.** An old failure message with wording the code no longer knows would look like a summary. Reading the text catches that, and leaving out its ID keeps it off the site.

### Risks

- Pressing Generate on a listed talk between the deploy and the script drops the waiting summary. A new one replaces it, unless that run fails or is canceled. Typing and saving a summary drops it too. Run the script right after the deploy, and don't press Generate on those talks first.
- Public talk pages are cached for hours, and the script does not clear that cache. A saved summary can take a while to show.
- The branch may conflict with PR 491 in `convex/`. It avoids the files that PR changes.

## Implementation Units

### U1. Script for waiting summaries

- **Goal:** List waiting summaries and, when told to, save them.
- **Requirements:** R5, R6, R7, R8
- **Files:** `convex/model/talks/waitingSummaries.ts`, `convex/model/talks/waitingSummaries.test.ts`, `convex/talks.ts`
- **Patterns to follow:** `listRepeatTalks` in `convex/model/talks/mediaId.ts`
- **Test scenarios:**
  - A dry run lists a waiting summary and leaves the talk unchanged.
  - Naming a talk saves its text, clears `draftSummary`, and a second run lists nothing for that talk.
  - A waiting summary on a talk that is not named is never changed.
  - A talk with a saved summary is listed as having one and is never changed.
  - The "pending" marker and a failure message are not listed and are kept.
- **Verification:** The new tests pass.

### U2. Stop reading waiting text

- **Goal:** Remove the summary "Draft" status and its text path.
- **Requirements:** R1, R2, R3, R4
- **Dependencies:** None
- **Files:** `convex/model/talks/generation/status.ts`, `convex/model/talks/summaryGenerate.ts`, `convex/model/users/mcp/gaps.ts`, `convex/model/users/mcp/drafts.ts`, `convex/model/users/mcp/tools.ts`, `src/features/talks/components/talk-generate-status.ts`, `src/features/talks/components/talk-pipeline-checklist.tsx`, `src/features/talks/components/talk-summary-fields.tsx`, and their tests
- **Test scenarios:**
  - Generate on a talk whose only summary is waiting text writes a new summary. This fails today.
  - The Summary box fills when a saved summary arrives, and keeps typed text.
  - Existing tests for pending, failed and off still pass.
- **Verification:** No `draft` stage kind remains, and typecheck passes.

## Verification Contract

- `pnpm check`, `pnpm typecheck`, `pnpm test`, `pnpm run audit:code`, `pnpm exec fallow audit --base origin/main`

## Definition of Done

- R1 to R7 are met, and the PR says how to run the script and that it is waiting on Luke (R8).
- VOLTA-676 is linked. No unused code from the old path remains.
