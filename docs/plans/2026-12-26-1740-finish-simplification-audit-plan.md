# Finish the simplification audit

Follow-up to #487 and #489. Covers bugs F and G and items 8 to 16 of the audit, in one PR with a commit for each part.

## Requirements

- R1 (F): deleting a speaker, collection or topic with two or more linked items returns the intended message.
- R2 (G): a signed-in user can favorite and unfavorite a clip from its page, and only a clip the public can see.
- R3: items 8 to 12 change no behavior beyond what they state.
- R4: a talk field marked private in the schema never reaches a public query.
- R5: the live site keeps working while Convex deploys. Public arguments only widen, and no return shape loses a field the site reads.

## Units

| Unit | Change | Proof |
| --- | --- | --- |
| U1 (F) | `.first()` in place of `getOneFrom`, whose `.unique()` throws on a second row | Delete tests that seed two linked rows |
| U2 (G) | `favoriteClip`, `isClipFavorited`, a clip button, and one shared button view | Convex tests for save, hidden clip and unfavorite |
| U3 (8) | One `EntityActionsMenu` behind the speaker, topic and collection menus | Existing speaker menu tests, unchanged |
| U4 (9) | One loader for each kind of form option, so talk pages stop loading 1,000 talks | Typecheck |
| U5 (10) | Real validators on the favorites and finished lists | Convex runs the validators in tests |
| U6 (11) | Topic pages paginate before looking up speakers | Existing topic query tests |
| U7 (12) | Normalize arguments before the cached call, so equal requests share one cache entry | Typecheck |
| U8 (14) | `privateTalkFields` in the schema, which `toPublicTalk` reads | Test that a public query returns none of them |
| U9 (15, 16) | Tests for JSON-LD escaping and email redaction | Each fails with its rule removed |

## Decisions

- KTD1 (G): add the button rather than remove clip favorites. The Favorites page already promises clips, and the table, list and remove action exist. Luke has a decision card for this.
- KTD2 (13): on hold. At least two published talks still have an unsaved summary in `draftSummary`, so removing it now would lose them. See VOLTA-676.
- KTD3 (14): `generationRunId` becomes private too. It is an internal id that no page reads.

## Not included

Moving every test to one import is its own PR.
