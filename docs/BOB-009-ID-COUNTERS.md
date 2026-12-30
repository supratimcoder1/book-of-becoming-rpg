# BOB-009 — Deterministic ID Counters

## Purpose

Provide a small deterministic allocator for stable IDs used by future entities, objects, locations and Book inscriptions. IDs must not depend on the language model remembering a previous number or inventing identifiers.

## API

`bobAllocateId(counterRecord, counterKey, prefix)` mutates only the supplied subsystem-owned counter record and returns a result object.

Successful result:

```js
{ ok: true, id: 'ent-000001', value: 1, reason: null }
```

Failure result:

```js
{ ok: false, id: null, value: null, reason: 'invalid-counter-value' }
```

The first allocation for a missing own counter starts at 1. Subsequent allocations increment it. The six-digit display width is a minimum; values above 999999 expand naturally.

## Ownership and schema

BOB-009 does not add a counter field to the `state.rpg` root and does not change schema version 1. A future subsystem chooses where its own counter record lives. For example, an entity registry may pass its `counters` object, while the reality ledger may pass a separate record. Prefixes keep IDs distinguishable across those independent sequences.

Use lower-case prefixes such as `ent`, `obj`, `loc`, and `ins`. Counter keys must be simple identifiers. Both are code-defined values, not model-generated free text.

## Safety rules

- A missing own counter begins at zero; inherited properties are never read as counter values.
- Existing counters must be non-negative safe integers.
- Invalid counters are rejected, not reset or coerced.
- Exhausted safe-integer counters fail without mutation.
- Failed allocations never mutate the counter record.
- Allocation is deterministic for an identical persisted counter state.
- The helper guarantees monotonicity within persisted state history, not uniqueness across platform undo/retry branches that restore an earlier snapshot.

This is data integrity, not a gameplay limitation. It does not cap how many things the Book can create; the safe-integer ceiling is a technical representation boundary, not an in-world rule.

## Scope boundary

BOB-009 does not define entity, inventory, location or inscription schemas. It does not create any gameplay records by itself. Those schemas will use this helper when their behaviour is implemented and tested.

## Verification

The Node test suite retains prior BOB-006/007/008 coverage and adds tests for sequential allocation, independent namespaces, formatting beyond six digits, missing counters, inherited counter properties, invalid arguments, invalid stored values, safe-integer exhaustion and failure non-mutation.
