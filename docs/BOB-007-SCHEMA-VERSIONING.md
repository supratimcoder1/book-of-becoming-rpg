# BOB-007 — RPG State Schema Versioning

## Purpose

Add an explicit schema version to the RPG-owned `state.rpg` namespace so future releases can safely evolve the data model without silently rewriting newer or incompatible saved Adventures.

## Why these root domains exist

The root is an organizational boundary, not a requirement to implement all gameplay systems in V0.1:

- `player`: player-character identity and later attributes, skills, traits, abilities, progression, and other player-owned state.
- `world`: current location and later durable world facts, locations, time, flags, rules and events. This does not imply a mandatory simulated world or questline.
- `entities`: records for persistent people and other living beings created or encountered. It is deliberately broader than NPCs because the Book can manifest any living entity. Character-specific details and relationships are added later.
- `inventory`: item records and ownership/quantity tracking. Keeping this separate from the player record allows items to have stable IDs, metadata and effects, and later supports transfers or world-held items.
- `quests`: optional objectives and their statuses. An empty container means no active quest system or mandatory main quest; players may ignore quests entirely.
- `reality`: the central Book of Becoming ledger. Later tasks will use it to record inscriptions and durable effects such as creations, edits, laws and changes to reality. The ledger records outcomes; it does not impose a power limit or cost on the Book.

Empty containers are intentional. BOB-007 does not define the detailed player, NPC, item, location, quest, or inscription sub-schemas.

## Schema v1

```json
{
  "schemaVersion": 1,
  "player": {},
  "world": {},
  "entities": {},
  "inventory": {},
  "quests": {},
  "reality": {}
}
```

The version is nested inside `state.rpg`; it does not replace or modify AI Dungeon's top-level `state` or its platform-owned fields.

## Compatibility and migration rules

1. Missing or structurally invalid `state.rpg`: create a fresh schema-v1 root, replacing only `state.rpg`.
2. Unversioned `state.rpg`: treat as the BOB-006 legacy schema v0 and migrate in place to v1.
3. Explicit `schemaVersion: 0`: migrate in place to v1.
4. `schemaVersion: 1`: keep the current version; create missing known domain containers and repair malformed known containers to empty objects.
5. Invalid version values (null, string, boolean, fractional, negative, etc.): return a safe failure and do not mutate `state.rpg`.
6. Version greater than 1: return `unsupported-future-schema` and do not mutate any part of the supplied state. An older script must not partially repair or downgrade a newer save.
7. Preserve valid known container data and unknown extension keys during migration and initialization.
8. Migration is idempotent: a second call on a v1 root makes no further change.

## Implementation

- `src/Library.js`: schema constant, initial root factory, compatibility guard and v0→v1 migration.
- `src/Input.js`: calls the initializer and logs a structured error result without changing player input.
- `tests/state-init.test.cjs`: deterministic tests covering fresh state, v0 migration, v1 idempotency, repair, future-version protection and Input integration.

## Verification boundary

The Node test suite validates deterministic JavaScript behaviour. AI Dungeon Script Test must still verify the versioned initializer in the actual scripting sandbox. Live persistence across multiple Adventure turns remains a separate runtime test and must not be inferred from Script Test alone.
