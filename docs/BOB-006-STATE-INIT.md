# BOB-006 — Idempotent RPG State Initialization

## Goal

Create the RPG-owned `state.rpg` namespace once, ensure its minimal V0.1 domain containers exist, and leave all platform-owned state and valid existing RPG data untouched.

## Initial V0.1 root shape

```json
{
  "player": {},
  "world": {},
  "entities": {},
  "inventory": {},
  "quests": {},
  "reality": {}
}
```

These are deliberately empty containers. BOB-006 does not define gameplay mechanics, character progression, item rules, NPC relationships, quest simulation, or Book inscription interpretation. Those schemas belong to later tasks and must not be guessed into the foundation.

## Behaviour

- If `state` is not an object, return a safe failure and do not mutate it.
- If `state.rpg` is missing or not an object (or is an array), replace only `state.rpg` with the initial root.
- If `state.rpg` is an object, preserve it and ensure each known domain container is an object.
- Repair malformed known containers to empty objects.
- Preserve valid known containers, their contents, unknown extension keys, and unrelated platform-owned fields such as `state.memory`, `state.message`, and `state.placeholders`.
- Repeated calls make no further changes.
- Input returns the player's original text unchanged.

## Implementation

- Shared helpers: `src/Library.js`
- First lifecycle invocation: `src/Input.js`
- Deterministic regression tests: `tests/state-init.test.cjs`

## Local test

Run with Node.js:

```bash
node tests/state-init.test.cjs
```

These tests validate pure JavaScript and hook integration in a local VM. They do not replace AI Dungeon Script Test or live Adventure persistence tests.

## Deferred to BOB-007

Add and validate the explicit schema version, including safe handling of unsupported future versions. This task intentionally avoids silently downgrading or migrating versioned state before that contract is defined.
