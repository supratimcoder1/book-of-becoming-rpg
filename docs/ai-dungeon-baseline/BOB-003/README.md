# BOB-003 — Pristine AI Dungeon Scripting Editor Baseline

## Capture record

- Task: BOB-003
- Evidence received: 2026-12-22 (Asia/Kolkata). Exact screenshot capture date was not separately stated.
- Source: user-provided screenshots and exact copied editor contents in the project conversation.
- Environment shown: desktop AI Dungeon Scripting Editor.
- Editor state visible in screenshots: top-level Saved indicator.
- This archive records the editor template, not a deployed Book of Becoming implementation.

## Captured editor structure

The editor shows a Shared Library section and three modifier sections: Input, Context, and Output. The Library contains only commented examples; its sample constant/function are commented out. Input, Context and Output each contain a `modifier(text)` function and the final `modifier(text)` invocation.

- `editor-snapshot/Library.js`: exact copied Library contents.
- `editor-snapshot/Input.js`: exact copied Input template.
- `editor-snapshot/Context.js`: exact copied Context template, including `// @cache-compatible`.
- `editor-snapshot/Output.js`: exact copied Output template.

## Script Test and console observations

The screenshots show a Script Test control for Input, Context and Output. The test pane contains a JSON input editor, a Submit button, and an Output area. The Console Log tab is also visible. The visible sample Input includes a `text` property and a `history` array containing action objects with `text`, `type`, and `rawText` fields. No Script Test was submitted in the captured session; the screenshot therefore proves the feature is present, not that any API behaviour has passed a test.

The screenshots show:

- Library selected in the first image.
- Input selected with the top of the template in the second image and the lower portion in the third image.
- Context selected in the fourth image; `// @cache-compatible` is visible.
- Output selected in the fifth image.

The user stated that the uncaptured lower portions of the other sections match the lower part visible in the Input screenshot. The exact copied source text in `editor-snapshot/` is the stronger source for each section.

## What the template documents

- Library declarations are intended to be available in modifier scripts.
- Input, Context and Output use `const modifier = (text) => { ... }` and end with `modifier(text)`.
- The templates demonstrate access to `text`, `history`, `state`, `state.memory`, `state.message`, placeholders, `storyCards`, Story Card helper functions, and `info` fields.
- Context includes the `@cache-compatible` annotation and a note that cache-efficient models require text to be appended after existing context.
- The Context template comments identify `info.memoryLength` as deprecated and `info.contextTokens` as the replacement.
- The Input template contains a commented `return { stop: true }` example. This is a sample comment, not evidence that it is safe or appropriate for the project's command parser.

## Not captured — still required to close BOB-003

The screenshots and script text do not establish the Scenario's Plot Components or runtime settings. Still capture:

1. AI Instructions, Plot Essentials, Author's Note and Story Summary, including whether each is absent or contains text.
2. Auto Summarization and Memory Bank settings.
3. Selected story model and actual context limit, if exposed in the UI.
4. Whether scripts are enabled for the Scenario.
5. Exact Scenario/editor version or UI build identifier, if exposed.

Do not infer these settings from the Scripting Editor screenshots.

## Safety and scope

No project code was pasted into the editor as part of this capture. No Script Test was submitted and no live adventure behaviour was tested. This is evidence capture only. Keep this baseline immutable; future deployments belong in the normal source files and release archive.
