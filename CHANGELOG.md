# Changelog

## Unreleased — V0.1 Core Foundation

- BOB-006: added the RPG-owned `state.rpg` namespace initializer in the shared Library and invoked it from Input.
- Added deterministic tests for initialization, idempotency, preservation of existing data, malformed-state repair, and Input integration.
- Kept the initial root schema intentionally minimal; detailed gameplay schemas and explicit schema-version compatibility remain separate tasks.
- BOB-007: added RPG state schema version 1, migration from unversioned BOB-006 state, and fail-safe guards for invalid or future schema versions.
- Expanded state initialization regression coverage for migration, idempotency, domain repair, and non-mutation of incompatible future saves.
- BOB-008: added pure defensive helpers for own-property checks and non-coercive string, number, and bounded-integer validation.
- Expanded deterministic tests for invalid values, inherited properties, length/range rejection, and read-only behaviour.
- BOB-009: added deterministic, subsystem-owned monotonic ID allocation with safe-integer exhaustion and non-mutating failure handling.
- Expanded regression coverage for ID sequences, independent prefixes, inherited/malformed counters, overflow, and failure non-mutation.
- BOB-010: added the V0.2 first-playable manifestation pipeline for persistent people, non-living objects and generic reality-change records, with a strict AI-to-script event protocol, atomic Output application, inscription ledger, Story Card synchronization and cache-compatible Context injection.
- Migrated RPG state from schema v0/v1 to v2 while preserving existing domain data and unknown extensions; added regression coverage for migration, creation, update/removal, clarification, rejection, output sanitization and persistence.

## 0.1.0-dev — 2026-11-23

- Expanded V0.1 scope to include version-controlled AI Instructions, Plot Essentials, Author's Note, Story Card templates, and scenario configuration.
- Added a context/memory policy for the approximately 4k-token target and a prompt-behaviour regression matrix.
- Clarified the difference between six-action Memories and 15-action Auto Summarization updates in the official Memory System documentation.
- Updated the AI Dungeon API contract with current context priority, Story Card trigger behaviour, state memory overrides, and prompt settings caveats.
- Baseline settings: Auto Summarization OFF, Memory Bank OFF, Story Summary absent/unused, maximum available context.

## 0.1.0-dev — 2026-11-17

- Initialized the Git repository and source-to-editor scaffold.
- Recorded the `onInput` stop-return documentation discrepancy for later live verification.
