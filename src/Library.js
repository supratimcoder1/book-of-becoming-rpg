/*
 * THE BOOK OF BECOMING — Shared Library
 *
 * BOB-006: establish the RPG-owned state namespace.
 * BOB-007: version the RPG state and guard unsupported schemas.
 *
 * The RPG owns only state.rpg. Never replace or repurpose platform-owned
 * state fields such as memory, message, or placeholders.
 */

const BOB_RPG_SCHEMA_VERSION = 1;

function bobIsRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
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
  const hasSchemaVersion = Object.prototype.hasOwnProperty.call(rpg, 'schemaVersion');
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
    // Currently unreachable for non-negative integers, but keeps the
    // compatibility policy explicit if supported versions change later.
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
