# BOB-008 — Defensive Validation Helpers

## Purpose

Add a small set of pure, reusable helpers for reading untrusted or incomplete state safely. These helpers are building blocks for later player, entity, inventory, and reality-ledger schemas; they do not introduce gameplay rules.

## Helpers

- `bobHasOwn(record, key)`: accepts only own properties on record-like objects, avoiding accidental reads from a prototype.
- `bobIsNonEmptyString(value)`: checks for non-empty text without coercing numbers or other values.
- `bobIsFiniteNumber(value)`: accepts only finite JavaScript numbers.
- `bobIsSafeIntegerInRange(value, min, max)`: validates an integer against inclusive safe-integer bounds.
- `bobReadOwnString(record, key, maxLength?)`: reads an own string, trims surrounding whitespace, and rejects empty or overlong content. The optional limit is measured in UTF-16 code units.
- `bobReadOwnInteger(record, key, min, max)`: reads an own integer inside inclusive bounds.

## Safety policy

These helpers are deliberately read-only. They do not coerce strings into numbers, silently truncate text, or clamp out-of-range values. Invalid input returns `false` or `null` so the caller must choose an explicit, feature-specific response. In particular, no generic helper should impose a fictional restriction on the Book of Becoming.

## Scope boundary

BOB-008 does not add fields to `state.rpg`, change its schema version, allocate IDs, parse commands, or modify Input/Context/Output behaviour. Those concerns have separate tasks and tests.

## Verification

`tests/state-init.test.cjs` retains the BOB-006/007 regression tests and adds coverage for own-property checks, type validation, inclusive range checks, trimming, length rejection, inherited-property rejection, and non-mutation of the source records.
