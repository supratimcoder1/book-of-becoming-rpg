## Unreleased — V0.1 Core Foundation

- BOB-007: added RPG state schema version 1, migration from unversioned BOB-006 state, and fail-safe guards for invalid or future schema versions.
- Expanded state initialization regression coverage for migration, idempotency, domain repair, and non-mutation of incompatible future saves.
