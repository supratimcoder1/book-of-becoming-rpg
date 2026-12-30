/*
 * THE BOOK OF BECOMING — Shared Library
 *
 * BOB-006: establish the RPG-owned state namespace.
 * BOB-007: version the RPG state and guard unsupported schemas.
 * BOB-008: add small, non-mutating validation/read helpers for later systems.
 * BOB-009: add deterministic monotonic ID allocation for subsystem-owned counters.
 *
 * The RPG owns only state.rpg. Never replace or repurpose platform-owned
 * state fields such as memory, message, or placeholders.
 */

const BOB_RPG_SCHEMA_VERSION = 1;

function bobIsRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Return true only for an own property on a plain record-like object. */
function bobHasOwn(record, key) {
  return bobIsRecord(record) &&
    typeof key === 'string' &&
    Object.prototype.hasOwnProperty.call(record, key);
}

/** Check for non-empty text without coercing other value types. */
function bobIsNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Check a number without coercing numeric strings, null, or booleans. */
function bobIsFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Validate a safe integer inside an inclusive range. */
function bobIsSafeIntegerInRange(value, min, max) {
  return Number.isSafeInteger(value) &&
    Number.isSafeInteger(min) &&
    Number.isSafeInteger(max) &&
    min <= max &&
    value >= min &&
    value <= max;
}

/**
 * Read and trim an own string property.
 * Returns null when absent, inherited, empty, the wrong type, or too long.
 * maxLength is optional and measured in JavaScript UTF-16 code units.
 */
function bobReadOwnString(record, key, maxLength) {
  if (!bobHasOwn(record, key)) return null;
  if (maxLength !== undefined && (!Number.isSafeInteger(maxLength) || maxLength < 1)) {
    return null;
  }

  const value = record[key];
  if (typeof value !== 'string') return null;

  const normalized = value.trim();
  if (normalized.length === 0) return null;
  if (maxLength !== undefined && normalized.length > maxLength) return null;

  return normalized;
}

/**
 * Read an own integer property inside an inclusive range.
 * Returns null rather than coercing or clamping invalid data.
 */
function bobReadOwnInteger(record, key, min, max) {
  if (!bobHasOwn(record, key)) return null;
  if (!bobIsSafeIntegerInRange(record[key], min, max)) return null;
  return record[key];
}

/**
 * Allocate a deterministic, monotonically increasing ID.
 *
 * The caller supplies the counter record owned by its subsystem. This helper
 * does not choose or add fields to state.rpg and does not change schema v1.
 * Missing own counters start at zero; each successful allocation increments
 * the counter before returning an ID. Invalid counters never get repaired.
 *
 * Example: bobAllocateId(state.rpg.entities.counters, 'person', 'ent')
 *          -> { ok: true, id: 'ent-000001', value: 1, ... }
 *
 * IDs are monotonic within the persisted counter history. Adventure undo/retry
 * may restore an earlier state snapshot, so this helper cannot promise global
 * uniqueness across branches that the platform later discards or replays.
 */
function bobAllocateId(counterRecord, counterKey, prefix) {
  if (!bobIsRecord(counterRecord)) {
    return { ok: false, id: null, value: null, reason: 'invalid-counter-record' };
  }

  if (
    typeof counterKey !== 'string' ||
    !/^[a-z][a-zA-Z0-9_]{0,31}$/.test(counterKey)
  ) {
    return { ok: false, id: null, value: null, reason: 'invalid-counter-key' };
  }

  if (
    typeof prefix !== 'string' ||
    !/^[a-z][a-z0-9-]{0,15}$/.test(prefix)
  ) {
    return { ok: false, id: null, value: null, reason: 'invalid-id-prefix' };
  }

  const current = bobHasOwn(counterRecord, counterKey)
    ? counterRecord[counterKey]
    : 0;

  if (!Number.isSafeInteger(current) || current < 0) {
    return { ok: false, id: null, value: null, reason: 'invalid-counter-value' };
  }

  if (current >= Number.MAX_SAFE_INTEGER) {
    return { ok: false, id: null, value: null, reason: 'counter-exhausted' };
  }

  const next = current + 1;
  counterRecord[counterKey] = next;

  return {
    ok: true,
    id: `${prefix}-${String(next).padStart(6, '0')}`,
    value: next,
    reason: null
  };
}

function bobCreateInitialRpgState() {
  // These are storage domains, not a commitment to implement every game
  // mechanic immediately. Detailed sub-schemas arrive in their own tasks.
  return {
    schemaVersion: BOB_RPG_SCHEMA_VERSION,
    player: {},
    world: {},
    entities: {},
    inventory: {},
    quests: {},
    reality: {}
  };
}

/**
 * Initialize or migrate the RPG-owned namespace in-place.
 *
 * Compatibility policy:
 * - Missing state.rpg: create the current root.
 * - Unversioned BOB-006 state or explicit schemaVersion 0: migrate to v1.
 * - Schema v1: preserve valid data and repair missing/malformed domain roots.
 * - Invalid schema version: fail without mutating state.rpg.
 * - Future schema version: fail without mutating state.rpg.
 */
function bobInitializeRpgState(state) {
  if (!bobIsRecord(state)) {
    return {
      ok: false,
      changed: false,
      created: false,
      migrated: false,
      schemaVersion: null,
      reason: 'invalid-platform-state'
    };
  }

  // A missing or structurally invalid root has no trustworthy schema to
  // preserve. Replace only the RPG-owned namespace; leave platform fields be.
  if (!bobIsRecord(state.rpg)) {
    state.rpg = bobCreateInitialRpgState();
    return {
      ok: true,
      changed: true,
      created: true,
      migrated: false,
      schemaVersion: BOB_RPG_SCHEMA_VERSION,
      reason: null
    };
  }

  const rpg = state.rpg;
  const hasSchemaVersion = bobHasOwn(rpg, 'schemaVersion');
  const storedVersion = rpg.schemaVersion;
  let migrated = false;

  // Check compatibility BEFORE repairing containers. This is important:
  // old code must never partially rewrite data written by a newer schema.
  if (!hasSchemaVersion || storedVersion === 0) {
    migrated = true; // BOB-006's original, unversioned root is schema v0.
  } else if (
    typeof storedVersion !== 'number' ||
    !Number.isSafeInteger(storedVersion) ||
    storedVersion < 0
  ) {
    return {
      ok: false,
      changed: false,
      created: false,
      migrated: false,
      schemaVersion: storedVersion,
      reason: 'invalid-schema-version'
    };
  } else if (storedVersion > BOB_RPG_SCHEMA_VERSION) {
    return {
      ok: false,
      changed: false,
      created: false,
      migrated: false,
      schemaVersion: storedVersion,
      reason: 'unsupported-future-schema'
    };
  } else if (storedVersion !== BOB_RPG_SCHEMA_VERSION) {
    return {
      ok: false,
      changed: false,
      created: false,
      migrated: false,
      schemaVersion: storedVersion,
      reason: 'unsupported-legacy-schema'
    };
  }

  let changed = false;
  const requiredContainers = [
    'player',
    'world',
    'entities',
    'inventory',
    'quests',
    'reality'
  ];

  // Preserve every valid domain object and its contents. Only missing or
  // malformed known containers are reset; unknown extension keys survive.
  for (let index = 0; index < requiredContainers.length; index += 1) {
    const key = requiredContainers[index];
    if (!bobIsRecord(rpg[key])) {
      rpg[key] = {};
      changed = true;
    }
  }

  if (migrated) {
    rpg.schemaVersion = BOB_RPG_SCHEMA_VERSION;
    changed = true;
  }

  return {
    ok: true,
    changed: changed,
    created: false,
    migrated: migrated,
    schemaVersion: BOB_RPG_SCHEMA_VERSION,
    reason: null
  };
}
