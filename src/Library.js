/*
 * THE BOOK OF BECOMING — Shared Library
 *
 * BOB-006: establish the RPG-owned state namespace without overwriting
 * platform state or inventing gameplay defaults prematurely.
 *
 * Keep this file free of turn-specific mutations. Functions declared here
 * are shared with Input, Context and Output modifiers.
 */

function bobIsRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function bobCreateInitialRpgState() {
  // These are intentionally empty domain containers. Mechanics and their
  // detailed schemas are introduced by later, separately tested tasks.
  return {
    player: {},
    world: {},
    entities: {},
    inventory: {},
    quests: {},
    reality: {}
  };
}

function bobInitializeRpgState(state) {
  if (!bobIsRecord(state)) {
    return {
      ok: false,
      changed: false,
      created: false,
      reason: 'invalid-platform-state'
    };
  }

  // Replace only an invalid/missing RPG namespace. Other platform-owned
  // state fields (memory, message, placeholders, etc.) remain untouched.
  if (!bobIsRecord(state.rpg)) {
    state.rpg = bobCreateInitialRpgState();
    return {
      ok: true,
      changed: true,
      created: true,
      reason: null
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

  // Repair malformed known containers but preserve every valid container,
  // its existing contents, and all unknown extension keys.
  for (let index = 0; index < requiredContainers.length; index += 1) {
    const key = requiredContainers[index];
    if (!bobIsRecord(state.rpg[key])) {
      state.rpg[key] = {};
      changed = true;
    }
  }

  return {
    ok: true,
    changed: changed,
    created: false,
    reason: null
  };
}
