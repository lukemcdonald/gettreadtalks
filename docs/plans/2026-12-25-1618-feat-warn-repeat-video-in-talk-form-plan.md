---
title: Warn About Repeat Videos in the Talk Form - Plan
type: feat
date: 2026-12-25
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Warn About Repeat Videos in the Talk Form - Plan

## Goal Capsule

- **Objective:** An admin who enters a video another talk already uses finds out before saving, and can open that other talk in one click.
- **Means:** The create and edit forms ask Convex for a talk with the same link or media ID and show the answer under Media URL (KTD1, KTD3).
- **Authority:** Linear VOLTA-675, then this plan, then repo conventions (`AGENTS.md`, `convex/_generated/ai/guidelines.md`, `docs/agents/testing.md`).
- **Execution profile:** One pull request from `main`.
- **Stop conditions:** Stop if the check needs a schema change or a change to the transcripts service.

## Product Contract

### Summary

The Media URL field in the talk form shows a warning when another talk already uses the same video. The warning names that talk and links to it.

### Problem Frame

AI chat checks for repeats before it creates a draft, but the form does not. "The Story of Redemption" was published with the Vimeo link of "The Risk of Love", and nothing pointed it out.

### Requirements

**The warning**

- R1. The create and edit forms show a warning under Media URL when another talk has the same link, or the same video under a different link.
- R2. The warning shows the other talk's title, or "Untitled talk" when it has none.
- R3. The title links to the talk's public page when it is published and has a speaker. Otherwise it links to its edit page.
- R4. The link opens in a new tab, so unsaved form values are kept.
- R5. The warning clears as soon as the link changes, and returns only if the new link is also in use.

**What it must not do**

- R6. The warning never blocks or delays saving.
- R7. A talk is never reported as a repeat of itself.
- R8. When the video lookup fails, an exact link match is still reported and the form otherwise works as it does today.
- R9. Only admins can run the check.

### Scope Boundaries

- The videos on existing talks are not changed.
- Clips have their own link field and are not checked.
- AI chat refuses the same repeats as before. Its softer "possible repeat" note gains one case (KTD1).
- Considered and not built: listing every other talk that shares the video. One link is enough to find the mistake. Reconsider if three or more talks often share a video.
- Considered and not built: skipping the video lookup when the editor opens with an unchanged link. It is one small request per visit. Reconsider if the transcripts service starts limiting requests.

## Planning Contract

### Key Technical Decisions

- KTD1. **One shared lookup for "another talk with this media".** Add it to `convex/model/talks/helpers.ts`. It matches on link first, then on media ID, and can leave out one talk. `loadRepeatTalk` in `convex/model/users/mcp/helpers.ts` calls it, still dropping an ID that is itself a web address. It replaces `loadPossibleRepeatTalk`. As a result, AI chat also reports a possible repeat when a draft shares an exact link but has no media ID yet.
- KTD2. **The warning says "Already used by".** A media ID that is a web address names a page, which can hold several videos, so "same video" could be false. "Already used by" is true in every case and needs one wording.
- KTD3. **A public Convex action runs the check.** The media ID comes from the transcripts service, and only actions can call it. The action first runs an internal query that requires an admin and looks for an exact link match. It calls the service only if that finds nothing, then queries again with the ID. The first query therefore keeps non-admins from triggering a service call. This matches how `suggestTalkDetails` checks access.
- KTD4. **Call the action from the browser, not through a server action.** Next.js runs server actions one at a time, so a slow check would hold up Save (R6).
- KTD5. **Pass the check into the form as a prop.** `docs/agents/testing.md` asks for Convex hooks to live in thin containers. `TalkEditorContainer` passes it to the editor, and the create form gets a small container of its own.
- KTD6. **Check after typing pauses, and tie each answer to its link.** The form waits half a second, and shows an answer only while its link is still the one in the field. A late answer for an older link is then ignored (R5).

## Implementation Units

### U1. Find another talk with the same media

- **Goal:** Convex can answer "which other talk uses this link or video?" for admins.
- **Requirements:** R1, R7, R8, R9
- **Dependencies:** none
- **Files:** `convex/model/talks/helpers.ts`, `convex/model/talks/mediaId.ts`, `convex/model/talks/mediaId.test.ts`, `convex/model/users/mcp/helpers.ts`, `convex/model/users/mcp/drafts.ts`, `convex/talks.ts`
- **Approach:**
  1. Add the shared lookup and move the MCP helpers onto it, per KTD1.
  2. Add the internal query and the action to `mediaId.ts`, per KTD3.
  3. Return only what the form needs: ID, slug, speaker ID, status and title. Return null when there is no match or the link is not a web address.
- **Patterns to follow:** `suggestTalkDetails` with `loadTalkSummarySource` for access. `loadRepeatTalk` for the match order.
- **Test scenarios:**
  - A short YouTube link finds the talk saved with the long link of the same video.
  - An exact link match is returned without calling the service.
  - A link nobody else uses returns null when the service answers with an error.
  - A page link whose ID is a web address finds the other talk on that page.
  - With the edited talk's own ID passed, its own link returns null.
  - When the edited talk and another talk share a link, the other talk is returned.
  - A signed-in non-admin is refused, and the service receives no request.
- **Verification:** The new tests and the existing repeat tests in `convex/mcp.test.ts` pass.

### U2. Show the warning in both forms

- **Goal:** The admin sees the warning and can open the other talk.
- **Requirements:** R1, R2, R3, R4, R5, R6, R7, R8
- **Dependencies:** U1
- **Files:** `src/features/talks/components/repeat-talk-warning.tsx`, `src/features/talks/components/repeat-talk-warning.test.tsx`, `src/features/talks/components/talk-form-fields.tsx`, `src/features/talks/components/create-talk-form.tsx`, `src/features/talks/components/create-talk-form.test.tsx`, `src/features/talks/components/talk-editor.tsx`, `src/features/talks/components/talk-editor.test.tsx`, `src/app/manage/(editor)/talks/new/_components/create-talk-form-loader.tsx`, `src/app/manage/(editor)/talks/new/_components/create-talk-form-container.tsx`, `src/app/manage/(editor)/talks/[talkId]/_components/talk-editor-container.tsx`
- **Approach:**
  1. Render the stock `Alert` with the `warning` variant directly under Media URL. Keep an element with the polite `status` role mounted and render the warning inside it, so screen readers announce a warning that arrives late.
  2. Follow KTD6 for timing. Skip empty values and values that are not web addresses.
  3. Build the link with `resolveTalkPublicPath` and fall back to `buildEntityEditPath`.
  4. Report a failed check with `reportUnexpectedError` and show nothing.
  5. In the create form, stop showing answers once the save starts, unless it fails. The new talk has the same link, and the form has no ID to leave out (R7).
  6. Wire the containers per KTD5. The editor's container adds the talk's own ID.
- **Test scenarios:**
  - A published talk with a speaker shows its title, linked to its public page in a new tab.
  - A draft links to its edit page.
  - A published talk without a speaker links to its edit page.
  - A draft without a title shows "Untitled talk".
  - Changing the link removes the warning, and a late answer for the old link does not bring it back.
  - A rejected check shows no warning.
  - The create form still saves while a check is unanswered, and does not then report the new talk as a repeat.
- **Verification:** The component tests pass. In a rendered form at desktop and phone widths, the warning sits under Media URL in light and dark themes.

## Verification Contract

| Gate | Command |
| --- | --- |
| Lint and format | `pnpm style`, then `pnpm check` |
| Types | `pnpm typecheck` |
| Tests | `pnpm test` |
| Code audit | `pnpm exec fallow audit --base origin/main` |
| Browser | Render the form with a repeat and look at both widths and both themes |

## Definition of Done

- Every requirement holds and every gate above passes.
- Any gate that cannot run in the build environment is named in the pull request.
- No abandoned code or unused exports remain in the diff.
