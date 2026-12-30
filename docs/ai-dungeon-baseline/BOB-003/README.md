# BOB-003 — Pristine AI Dungeon Scripting and Scenario Baseline

## Capture record

- Task: BOB-003
- Evidence received: 2026-12-22 and 2026-12-30 (Asia/Kolkata). Exact screenshot capture dates were not separately stated.
- Source: user-provided screenshots and exact copied editor contents in the project conversation.
- Environment shown: desktop AI Dungeon Scenario editor and Scripting Editor.
- Scenario visibility shown: Private.
- Editor state shown: Saved.
- This archive records the pre-implementation editor and Scenario configuration; it is not a deployed Book of Becoming implementation.

## Captured scripting editor structure

The Scripting Editor shows a Shared Library section and three modifier sections: Input, Context, and Output.

| File | Captured content |
|---|---|
| `editor-snapshot/Library.js` | Exact copied Library starter template; sample constant/function are commented out. |
| `editor-snapshot/Input.js` | Exact copied Input starter template. |
| `editor-snapshot/Context.js` | Exact copied Context starter template, including `// @cache-compatible`. |
| `editor-snapshot/Output.js` | Exact copied Output starter template. |

Input, Context and Output each define `const modifier = (text) => { ... }` and invoke `modifier(text)` as the final line. The templates demonstrate `text`, `history`, `state`, `state.memory`, `state.message`, placeholders, `storyCards`, Story Card helper functions, and `info` fields.

## Script Test and console observations

The screenshots show Script Test for Input, Context and Output. The test pane contains a JSON input editor, Submit button, and Output area. Console Log is also visible. The default sample Input includes `text`, `history`, `storyCards`, `info`, and `state` data.

No Script Test was submitted in the captured session. The screenshots establish that the test interface is available, not that any API behaviour has passed.

## Scenario editor configuration observations

See `SCENARIO-EDITOR-ADDENDUM.md` and the corresponding screenshots in `screenshots/`.

- Opening type: Story.
- Story opening: blank; counter shows `0 / 4000`.
- No additional Plot Component cards are visible in the captured Plot view.
- Story Cards tab shows `0`; the visible New Story Card dialog is blank and no card was created.
- Scenario `Enable scripts` toggle is ON.
- The lower list in the Scripts tab says there are no separately attached Adventure Scripts. This is distinct from the Scenario's own four-section scripting editor captured above. Current Latitude documentation distinguishes Scenario scripts written in the editor from separately attachable Adventure Scripts.
- Details view shows Private visibility, a cover image, and unpopulated Title, Description, Tags and Markdown description fields (placeholder text is not a saved value).

## Important distinction: Scenario scripts versus attached Adventure Scripts

The empty attached-Scripts list does not mean the Scenario's own scripting editor is absent or disabled. Scenario code is entered in the four-section editor and runs in Adventures created from that Scenario. Separately published or reusable Adventure Scripts can be attached from the Scripts tab. The current official guide describes these as separate mechanisms.

## Test input fixture

`script-test-input.json` preserves the JSON payload supplied for Script Test. It is an input fixture, not a test result. No pass/fail status is claimed.

The fixture contains `info.storyModel`. The current scripting reference documents `info.storyModel` for Context and Output, not Input. It documents `info.contextTokens` and `info.maxChars` for Context, and `info.emptyOutputReason` for Output. Build hook-specific test payloads; do not assume every `info` property exists in every hook.

## Not captured — assigned to BOB-023 / Scenario configuration verification

The Scenario editor screenshots do not show the Adventure's Gameplay → Models → Memory System or account-level Gameplay settings. These remain to be captured and verified under BOB-023:

- Auto Summarization.
- Memory Bank.
- Optimized Context for the selected model.
- Selected story model and actual context length.
- Account-level Gameplay → Allow Scripts.

No editor build/version identifier is visible in the supplied screenshots; record it only if the UI exposes one.

## Test status

- Editor source snapshots: captured.
- Scenario Plot / Story Cards / Scripts / Details views: captured.
- Script Test submitted: no.
- Live Adventure runtime test: no.
- BOB-005 API behaviour: not yet verified.

## Official references checked 2026-12-30

- Scripting: https://help.voyage.io/scripting
- Plot Components: https://help.voyage.io/faq/plot-components
- Context assembly: https://help.voyage.io/faq/what-goes-into-the-context-sent-to-the-ai
- System settings: https://help.voyage.io/understanding-settings
