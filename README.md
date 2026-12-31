# The Book of Becoming

An open-ended AI Dungeon scenario where the player's Book can manifest, modify, or remove people, objects, places, histories, abilities, and other aspects of reality.

The AI interprets intent and narrates the world. RPG-owned scripts validate and persist the authoritative state under `state.rpg`.

## Current status

**V0.2 — First Playable** is implemented in the source files and available on the `feat/BOB-010-first-playable` development branch.

- Schema V2 supports living people, non-living objects, and general reality-change records.
- Natural-language Book inscriptions are captured in `Input.js`.
- `Context.js` provides authoritative active records and a cache-compatible event protocol.
- `Output.js` validates and atomically applies create, update, remove, and clarification events.
- Inscription history, stable IDs, schema migration, Story Card synchronization, and visible-output sanitization are implemented.
- Combat, progression, inventory gameplay, mandatory quests, and autonomous off-screen world simulation remain out of scope.

V0.1 foundation work remains relevant: it established the repository, scenario baseline, schema migration, defensive validation, and deterministic ID allocation.

## How it works

1. The player writes or says an intentional instruction addressed to the Book.
2. `Input.js` detects the inscription and stores it as pending RPG state.
3. `Context.js` injects a compact world snapshot and a strict event handoff for the AI.
4. The AI narrates the result and emits exactly one internal `BOB_EVENT_V1` JSON event.
5. `Output.js` validates and applies the event atomically, updates Story Cards, and removes internal JSON from the visible reply.

Ambiguous inscriptions use a clarification event. Until an answer is supplied, the original instruction remains pending.

## Repository layout

| Path | Purpose |
|---|---|
| `src/Library.js` | Shared state, migration, validation, event, ID, and synchronization helpers |
| `src/Input.js` | Inscription detection and pending-instruction handoff |
| `src/Context.js` | Cache-compatible context injection and event protocol |
| `src/Output.js` | Event validation, atomic state application, sanitization, and Story Cards |
| `prompts/` | Canonical AI Instructions, Plot Essentials, Author's Note, and Story Card templates |
| `tests/` | Deterministic Node.js regression tests and test matrices |
| `docs/` | Architecture, release, scenario, API, rollback, and live-test documentation |
| `CHANGELOG.md` | Chronological implementation history |

The AI Dungeon editor copies of these scripts are separate from this repository. Keep the source files and deployed editor text in sync.

## AI Dungeon deployment

The scenario uses the four AI Dungeon scripting sections and three manually installed prompt components:

| Repository file | AI Dungeon location |
|---|---|
| `src/Library.js` | Library |
| `src/Input.js` | Input (`onInput`) |
| `src/Context.js` | Context (`onModelContext`) |
| `src/Output.js` | Output (`onOutput`) |
| `prompts/AI-INSTRUCTIONS.md` | Plot → AI Instructions |
| `prompts/PLOT-ESSENTIALS.md` | Plot → Plot Essentials |
| `prompts/AUTHORS-NOTE.md` | Plot → Author's Note |

The Library is shared helper code, but do not rely on imports between the four editor sections. Each hook must remain valid in the AI Dungeon script environment.

Before deployment:

1. Back up the four editor scripts and three prompt fields.
2. Copy the source files into their matching editor sections.
3. Install the three prompt components manually.
4. Use a disposable Adventure for every validation pass.
5. Archive the deployed text and configuration.

Follow the scenario baseline in `docs/SCENARIO-CONFIG.md`. In particular, use a non-empty AI Instructions component and keep Auto Summarization and Memory Bank disabled until they are tested and intentionally changed.

## Local verification

There is no package manager or build step. Tests run directly with Node.js:

```bash
node tests/state-init.test.cjs
node tests/bob009-id-counters.test.cjs
node tests/bob010-manifestation.test.cjs
node --check src/Library.js
node --check src/Input.js
node --check src/Context.js
node --check src/Output.js
```

For AI Dungeon integration, follow `docs/BOB-010-LIVE-TESTS.md`. Script Tests verify hook behavior; a disposable live Adventure is required to verify actual model event emission and persistence across turns.

## State model

The authoritative RPG data is stored in `state.rpg`.

- `player`: player identity and future progression data
- `world`: locations, world facts, and non-living objects
- `entities`: living people and NPCs
- `inventory`: carried or owned items
- `quests`: optional objectives
- `reality`: generic reality changes and the inscription ledger
- `runtime`: transient handoff data

Schema V2 migrates existing V0/V1 data in place without discarding unknown extension keys or valid existing domains. Invalid and future versions are not silently downgraded.

Persistent records include:

- **Person:** open-ended JSON profile plus name, summary, location, status, and timestamps
- **Object:** properties, functions, condition, location, status, and timestamps
- **Reality change:** a general durable record for manifestations outside the person/object models
- **Inscription:** the applied operation, target, original instruction, and action metadata

Story Cards are a secondary model-facing reference. `state.rpg` remains authoritative.

## Event protocol

The AI emits one internal event block as the first content in its reply, followed by visible narrative. Output extracts the event block before showing the response to the player.

```text
[[BOB_EVENT_V1]]
{"version":1,"operation":"create","kind":"person","name":"Mira"}
[[/BOB_EVENT_V1]]
```

Supported operations are `create`, `update`, `remove`, and `clarify`. Supported kinds are `person`, `object`, and `reality_change`.

Output rejects malformed, multiple, unbalanced, unsupported, or ungrounded events. A failed event restores the pre-event RPG state and removes internal event data from the visible reply. A missing event is never accepted as evidence that an inscription succeeded. A missing or invalid event preserves the original pending inscription for Retry. Context rebuilds the handoff for subsequent generations. A new player action replaces or clears an unsuccessful pending inscription. Successful application clears the pending marker.

## Scenario configuration

- Use the maximum available context for the selected model/account.
- Disable Auto Summarization and Memory Bank unless an experiment changes the baseline.
- Keep Story Summary absent or unused.
- Keep dynamic context compact and relevant.
- Use selective, concise Story Cards as references rather than as the authoritative database.
- Verify actual prompt assembly in the Context Viewer.

See `docs/CONTEXT-AND-MEMORY.md` and `docs/AI-DUNGEON-API-CONTRACT.md` for platform behavior and implementation constraints.

## Development workflow

Use short-lived task branches and one logical change per commit. The branch convention is:

```text
main
work/v0.1-foundation
feat/BOB-###-short-name
fix/BOB-###-short-name
test/BOB-###-short-name
```

Example:

```bash
git switch work/v0.1-foundation
git switch -c feat/BOB-010-first-playable
git status --short
git log --oneline --decorate --graph -20
```

Use Conventional Commit messages with a Task ID:

```text
feat(state): add manifestation pipeline [BOB-010]
test(state): cover event rollback [BOB-010]
```

Before merging or tagging:

1. Run the complete deterministic test command set.
2. Run the relevant AI Dungeon Script Tests.
3. Run the live-smoke flow in a disposable Adventure.
4. Archive the exact scripts, prompts, configuration, and test evidence.

Tags are for verified releases only; a tag must point to the source and prompt text that was deployed.

## Rollback and release safety

Git restores canonical source and prompt files. It does not rewind `state.rpg` stored in an existing AI Dungeon adventure or modify live Scenario editor fields.

Before replacing scripts or prompt text, back up and duplicate the test Adventure. Do not assume undo, retry, or Git rollback restores runtime state. Follow `docs/GIT-ROLLBACK.md` before restoring source or redeploying a known-good release.

## Product and roadmap references

- `docs/CORE-DESIGN.md` — non-negotiable product principles
- `docs/ROADMAP.md` — V0.1, V0.2, and V0.3 boundaries
- `docs/V0.1-SCOPE.md` — completed foundation scope
- `docs/BOB-010-FIRST-PLAYABLE.md` — implemented V0.2 vertical slice
- `docs/BOB-010-LIVE-TESTS.md` — AI Dungeon Script Test and live Adventure procedure
- `docs/SCENARIO-CONFIG.md` — editor configuration baseline
- `docs/GIT-ROLLBACK.md` — source and deployment rollback
- `CHANGELOG.md` — current implementation history
