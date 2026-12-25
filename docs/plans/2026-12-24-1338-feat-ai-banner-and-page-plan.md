---
title: AI Banner and AI Page - Plan
type: feat
date: 2026-12-24
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# AI Banner and AI Page - Plan

## Goal Capsule

- **Objective:** A visitor can see what asking an AI app about TREAD Talks gets them, and can connect their app without reading developer documentation.
- **Means:** A dark tabs banner on the homepage and a rebuilt `/ai` page that share one look (KTD1, KTD2).
- **Authority:** This plan (which records Luke's decisions and later changes to the approved mockup), then `AGENTS.md`, then Linear VOLTA-671 for background.
- **Execution profile:** One pull request.
- **Stop conditions:** Stop if the banner needs edits to `src/components/ui/primitives/` or raw color values.

---

## Product Contract

### Summary

The homepage gets a full-width, rounded, dark banner with a spotlight image tinted brand red. Four vertical tabs change a panel that shows a sample question and a short answer. `/ai` opens with the same dark look, then gives prompts to try, setup steps per app, and an open list of tools.

### Problem Frame

`/ai` opens with a block of JSON and a list of tool names, so it reads like developer documentation. The homepage does not mention the connector at all. A visitor has no way to learn what they could ask.

### Key Decisions

- **Dark banner with vertical tabs** (session-settled: user-approved, chosen over a simple banner and over prompt cards: visitors see the result before any setup). Governs R1, R2, R3.
- **Sample answers read as chat text with links** (session-settled: user-directed, chosen over cards with speaker photos: the connector returns text, so cards would overpromise). Governs R4.
- **Joyful prompts lead** (session-settled: user-directed, chosen over mostly suffering and grief prompts). Governs R5.
- **Four filled tabs, each with a one-line description** (session-settled: user-directed, chosen over three plain text tabs, then over five filled tabs with Plan your listening). Governs R2.
- **The banner closes the homepage, below Featured Speakers** (session-settled: user-directed, chosen over between the two featured sections). Governs R1.
- **A shorter banner** (session-settled: user-directed: the content did not earn the height). Governs R3.
- **A text link into setup** (session-settled: user-directed, chosen over a red button: the button drew too much attention). Governs R3.
- **The copy covers more than talks** (session-settled: user-directed, chosen over talk-only wording: people can also ask about speakers, topics, clips and series). Governs R2, R6.
- **Short, punchy titles and copy on `/ai`** (session-settled: user-directed, chosen over the current documentation tone). Governs R6.

### Requirements

**Homepage banner**

- R1. The banner sits below Featured Speakers, full container width, rounded, and dark in both site themes, with a background image.
- R2. Four filled tabs (Find a talk, Discover a speaker, Follow a series, Keep track) each show a sample question and a short answer in the panel, by click and by keyboard. On desktop each tab also shows one line of description. The banner's title and sentence name more than talks.
- R3. The banner is as short as its content allows, switching tabs does not move the content below it, and one quiet text link leads to `/ai`.

**Shared content**

- R4. Sample answers are plain text with links to real talks, clips and speakers on the site.
- R5. Prompts lead with joy. At most one prompt is about anxiety, and none is about suffering or death.

**AI page**

- R6. `/ai` has a new title that covers more than talks, short headings, prompts about talks, speakers, topics and series, and the banner's dark look at the top with three clickable sample conversations.
- R7. A visitor can copy what their app needs in step 0, then follow the steps: the connector address (shown without `https://` but copied in full) for Claude and ChatGPT, or the config for Cursor.
- R8. The sample conversation says that saving something asks for sign-in the first time. There is no separate account section (session-settled: user-directed).
- R9. Tool names are shown in an open list with a line between rows, and the JSON config is step 0 of the Cursor steps. `create_talk` is not listed, because only admins can use it.

### Scope Boundaries

- No change to the connector or its tools.
- No analytics events for the banner. The hero buttons have none, and connector use is already tracked. Reconsider if Luke wants click counts.
- No automatic check that the linked talks still exist. A renamed talk would show as a normal 404 and the fix is one line. Reconsider if slugs change often.

#### Deferred to Follow-Up Work

- Real talk cards inside chats, using MCP Apps.
- A Joy topic in the catalog, so real answers match the sample.

### Sources

- Approved mockups: `/home/user/mock` (machine-local, best effort). A missing prototype is not a blocker, and these requirements govern any disagreement.
- Claude setup steps: https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp.md
- ChatGPT setup steps: https://mcptest.io/learn/connect-mcp-server-to-chatgpt and https://fastero.com/blog/chatgpt-mcp. These are third-party guides and disagree on which paid plans qualify.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **Scope the site's own dark tokens to the banner with the `dark` class.** `src/assets/theme.css` defines every dark token under `.dark`, so a nested `dark` container is dark in both themes with no raw colors.
- KTD2. **One shared surface, one sample conversation and one set of filled tabs.** Both pages use them, so the look cannot drift. They live in a new `src/features/ai/components`, per the presentational component rule.
- KTD3. **Use the COSS `Tabs` wrapper in vertical orientation.** It supplies roles and arrow-key focus. The shared tab list passes `activateOnFocus`, because the default waits for Enter or Space. The phone row is layout only, so Up and Down step through the tabs in order. Styling goes through `className`, and the primitive stays untouched.
- KTD4. **Reserve the panel height with a minimum height from the spacing scale.** The desktop panel is padded, so it can be a little taller than the tab list and needs its own minimum. `/ai` holds longer conversations and keeps a minimum at every width. Stacking all panels would fight the browser's `hidden` rule.
- KTD5. **Show the tools as a description list with divided rows** (session-settled: user-directed, chosen over a closed section: Luke asked for a clean, stacked list).
- KTD6. **Keep sample content in one static data file with paths from the existing path helpers.** The samples are marketing copy, so they do not need a database read.
- KTD7. **The left column of each `/ai` row matches the homepage's section intros** (session-settled: user-directed): a small uppercase label, then a bold lead and one sentence. Both use `src/components/section-intro.tsx`, so they cannot drift.

### Assumptions

- Luke supplied the background image, a figure of Jesus in a crown of thorns under a beam of light (session-settled: user-directed, replacing the plain spotlight photo by Mads Schmidt Rasmussen on Unsplash). It is stored as a compressed grayscale WebP. It gets a softened brand red tint, with no orange (session-settled: user-directed). `public/images/ai-sunrise.jpg` stays in the repo as the backup (session-settled: user-directed).
- The page title and the banner title are both "Explore the library with AI".
- The Keep track sample carries a line about signing in, so favorites do not look anonymous.
- The ChatGPT steps say a paid plan is needed and do not name one, because the sources disagree on which.

### Risks

- The setup steps have not been tried in the real apps. The pull request says so.

---

## Implementation Units

### U1. Shared surface, sample conversation and content

- **Goal:** Build the pieces both pages use.
- **Requirements:** R1, R4, R5 (KTD1, KTD2, KTD6)
- **Dependencies:** None
- **Files:** `src/features/ai/components/ai-surface.tsx`, `src/features/ai/components/sample-conversation.tsx`, `src/features/ai/components/sample-tabs.tsx`, `src/features/ai/sample-conversations.ts`, `public/images/ai-light.webp`, `public/images/ai-sunrise.jpg` (backup, unused)
- **Approach:** The surface renders a black and white image, a `primary` tint in `mix-blend-multiply` over a dark base, a gradient made from the background token, and its children. On desktop the image fills the right side and fades out toward the text. There the chat sits on a see-through dark panel with rounded right corners that fades to nothing toward the tabs (session-settled: user-directed, chosen over a full box and over no box). The conversation renders a question bubble, one line of answer, and a list of points, most of them links. An answer can open with a linked talk and end with a closing line. The filled tab list and panel are shared, and each tab holds one or more conversations.
- **Patterns to follow:** `src/components/hero/hero-section.tsx`
- **Test scenarios:** Test expectation: none -- static presentation with no logic.
- **Verification:** Both themes show the same dark surface with readable text.

### U2. Homepage banner

- **Goal:** Put the tabs banner on the homepage.
- **Requirements:** R1, R2, R3 (KTD3, KTD4)
- **Dependencies:** U1
- **Files:** `src/features/ai/components/ai-banner.tsx`, `src/app/page.tsx`
- **Approach:** On desktop the title and the `/ai` link share the top row, with the tab list and the panel at equal height below, so the tabs do not add a second stack of height. On phones the tabs wrap as short labels, and the link follows the panel.
- **Test scenarios:** Test expectation: none -- tab behavior belongs to the vendor primitive, and `docs/agents/testing.md` rules out testing the framework.
- **Verification:** In a browser at 390 and 1280 pixels, every tab changes the panel by click and arrow key, content below stays put, every sample link opens a real page, and the link opens `/ai`.

### U3. AI page

- **Goal:** Rebuild `/ai`.
- **Requirements:** R4, R5, R6, R7, R8, R9 (KTD2, KTD5)
- **Dependencies:** U1
- **Files:** `src/app/ai/page.tsx`, `src/features/ai/components/connect-steps.tsx`, `src/features/ai/components/copy-line.tsx`, `src/hooks/use-copy.ts`, `src/components/section-intro.tsx`, `src/components/featured-grid.tsx`, `src/components/ui/code-block.tsx`
- **Approach:**
  1. Dark opening with the `h1` at the banner's title size and one sentence, aligned to the top. Three filled tabs below it (Find a talk, Discover a speaker, Follow a series) each open a two-step sample conversation (session-settled: user-directed, chosen over one fixed conversation). The follow-up answers say something useful drawn from the catalog's own talk summaries, and the three run to roughly the same height (session-settled: user-directed). No button, because the setup steps are on the same page (session-settled: user-directed).
  2. Prompts to try, in three groups of divided rows that match the tool list. Clicking a prompt copies it (session-settled: user-directed).
  3. Tabs for each app with numbered, divided steps. Step 0 copies what that app needs: the address, or the full config for Cursor (session-settled: user-directed, chosen over a full-width address box and a copy line in the left column).
  4. The tool list.
- **Test scenarios:** Clicking a prompt copies its text without the quote marks and announces it. The existing `e2e/ai.spec.ts` still finds the `copy-mcp-url` control on the visible address.
- **Verification:** One `h1`, section titles are `h2`, and the address stays on one line from 320 to 1280 pixels.

---

## Verification Contract

- `pnpm style`, `pnpm check`, `pnpm typecheck`, `pnpm test`, `pnpm run audit:code`, `pnpm exec fallow audit --base origin/main`
- Browser check of `/` and `/ai` at 390 and 1280 pixels, in light and dark.
- Each sample link on the live site opens a page with no `NEXT_HTTP_ERROR_FALLBACK;404` marker and a heading that matches the sample. Status 200 proves nothing here, because missing talks also answer 200.

## Definition of Done

- R1 to R9 hold in the browser check.
- The verification commands pass, or a failure is shown to exist on `main` already.
- `AGENTS.md` gains one line for the dark surface rule.
- No abandoned code or mockup files are in the diff.
