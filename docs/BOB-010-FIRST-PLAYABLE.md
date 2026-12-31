# BOB-010 — First Playable Manifestation Vertical Slice

## Release placement

This task begins V0.2 — First Playable. It intentionally combines the person/object record models, the AI-to-script event contract, same-turn manifestation, persistent modification/removal, Story Card synchronization and compact Context injection. It replaces the previous idea of building optional command utilities before gameplay.

## Supported gameplay loop

1. Input detects an intentional instruction addressed to the Book and stores the pending instruction in RPG-owned runtime state.
2. Context appends engine-verified active records and a strict event handoff. The Context script is append-only and marked `// @cache-compatible`.
3. The AI interprets the player's intent, narrates the outcome and appends one JSON event inside `[[BOB_EVENT_V1]]` delimiters. A materially ambiguous instruction uses `operation: "clarify"` instead.
4. Output parses the event, validates its operation and data, applies it atomically, allocates stable IDs and records the inscription. Internal event data is removed from the visible reply.
5. Story Cards are synchronized as a secondary model-facing reference. Persistent state remains authoritative.

## Schema version 2

V2 retains the six original top-level domains and adds explicit sub-records:

- `entities.people`: persistent living people/NPCs.
- `entities.counters`: person ID sequence.
- `world.objects`: persistent non-living objects in the world (not the player's inventory).
- `world.counters`: object ID sequence.
- `reality.records`: general records for inscriptions outside the specialized person/object models.
- `reality.inscriptions`: durable record of every applied Book instruction.
- `reality.counters`: inscription and generic reality-change ID sequences.
- `runtime.pendingInscription`: transient handoff between Input, Context and Output.

Unversioned V0 and V1 saves migrate to V2 in place. Existing domain content and unknown extension keys are preserved. Invalid or future schema versions are not modified.

## Record models

### Person

`{ id, kind: "person", name, summary, profile, location, status, createdAtAction, updatedAtAction }`

`profile` is open-ended JSON. It is not a fixed schema or ability whitelist. Skills, traits, memories, relationships, appearance, knowledge, powers and user-invented categories can all be stored there. The AI narrates dialogue and autonomous behaviour from the profile; the script stores canon.

### Object

`{ id, kind: "object", name, summary, properties, functions, condition, location, status, createdAtAction, updatedAtAction }`

Objects are world-held creations, not automatically inventory. They have no personality, dialogue or autonomous decision-making.

### General reality change

`{ id, kind: "reality_change", name, summary, details, location, status, createdAtAction, updatedAtAction }`

This keeps the Book's fictional scope unrestricted while specialized person/object behaviour is implemented first.

### Inscription ledger

Each successful create/update/remove records an inscription ID, operation, kind, target ID/name, original player instruction and action count. Failed or ambiguous inscriptions are not recorded as applied changes.

## Event protocol

The model appends exactly one internal block at the end of its reply:

`[[BOB_EVENT_V1]]` followed by a single JSON object, followed by `[[/BOB_EVENT_V1]]`.

Operations are `create`, `update`, `remove`, or `clarify`. Kinds are `person`, `object`, or `reality_change`. The model must use IDs from the Context record list for updates/removals and must not invent target IDs.

The Output hook rejects malformed, multiple, unbalanced, unsupported or ungrounded events. State application is atomic: any error restores the pre-event RPG state. If an expected event is missing or invalid, visible prose claiming success is replaced with a safe failure message; no false manifestation is shown.

The event payload has a 28,000-character technical ceiling, a JSON nesting ceiling of 12 and a node ceiling of 4,000 to protect the AI Dungeon state/time sandbox. These are implementation safety bounds, not fictional limits on the Book.

## Clarification

The AI emits `operation: "clarify"` with one question. Output preserves the pending inscription. The next player action is treated as the clarification answer unless it is a new Book instruction or the player cancels. Context then asks the AI to resolve the original instruction using that answer.

## Story Cards and Context

A Story Card is created/updated for a manifested record when the platform functions are available. It is a secondary reference, not the authoritative database. Removed records have their managed Story Card removed. Context appends up to ten active records, prioritizing those mentioned in recent actions and then recently updated records.

The Context hook only appends text and is marked `// @cache-compatible`, following the current AI Dungeon requirement for Optimized Context. It uses `info.maxChars` to budget record injection; if there is not enough room for the required event protocol, it omits the protocol rather than exceeding the context budget, and Output safely refuses to apply an unverified manifestation.

## Scope boundary

This is the first playable vertical slice, not a full simulation. NPC conversations use the stored profile and normal AI narration; long-horizon relationship/memory evolution, detailed object-use state transitions, combat, progression and autonomous off-screen simulation remain V0.3 work. The Book's fictional capabilities are not narrowed by these implementation milestones.

## Verification boundary

Node tests verify migration, event validation/application, atomic rollback, ID persistence, Context instructions, Story Card calls, and Output sanitization. AI Dungeon Script Test must then verify Input/Context/Output hook integration. A disposable live Adventure is required to establish that the chosen model reliably emits the internal event block and that the state survives multiple real turns.
