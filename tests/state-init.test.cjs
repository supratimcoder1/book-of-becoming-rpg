'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const librarySource = fs.readFileSync(path.join(root, 'src', 'Library.js'), 'utf8');
const inputSource = fs.readFileSync(path.join(root, 'src', 'Input.js'), 'utf8');

function loadLibrary(extra = {}) {
  const sandbox = { ...extra };
  vm.createContext(sandbox);
  vm.runInContext(librarySource, sandbox, { filename: 'Library.js' });
  return sandbox;
}

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    process.stdout.write(`PASS ${name}\n`);
  } catch (error) {
    failed += 1;
    process.stderr.write(`FAIL ${name}\n${error.stack}\n`);
  }
}

test('creates a missing RPG namespace with schema version 1 and all six domains', () => {
  const state = {
    memory: { context: 'keep me' },
    placeholders: [{ question: 'class', answer: 'Cleric' }]
  };
  const sandbox = loadLibrary();
  const result = sandbox.bobInitializeRpgState(state);

  assert.equal(result.ok, true);
  assert.equal(result.created, true);
  assert.equal(result.migrated, false);
  assert.equal(result.schemaVersion, 1);
  assert.deepEqual(plain(state.rpg), {
    schemaVersion: 1,
    player: {}, world: {}, entities: {}, inventory: {}, quests: {}, reality: {}
  });
  assert.equal(state.memory.context, 'keep me');
  assert.equal(state.placeholders[0].answer, 'Cleric');
});

test('migrates an unversioned BOB-006 root and preserves existing player/world data', () => {
  const state = {
    rpg: {
      player: { name: 'Elara', attributes: { strength: 12 } },
      world: { currentLocationId: 'loc-test' },
      extension: { marker: true }
    }
  };
  const playerRef = state.rpg.player;
  const worldRef = state.rpg.world;
  const sandbox = loadLibrary();
  const result = sandbox.bobInitializeRpgState(state);

  assert.equal(result.ok, true);
  assert.equal(result.migrated, true);
  assert.equal(result.changed, true);
  assert.equal(state.rpg.schemaVersion, 1);
  assert.equal(state.rpg.player, playerRef);
  assert.equal(state.rpg.world, worldRef);
  assert.deepEqual(plain(state.rpg.player), { name: 'Elara', attributes: { strength: 12 } });
  assert.deepEqual(plain(state.rpg.world), { currentLocationId: 'loc-test' });
  assert.deepEqual(plain(state.rpg.extension), { marker: true });
  assert.deepEqual(plain(state.rpg.entities), {});
  assert.deepEqual(plain(state.rpg.inventory), {});
  assert.deepEqual(plain(state.rpg.quests), {});
  assert.deepEqual(plain(state.rpg.reality), {});
});

test('migrates explicit schema version 0', () => {
  const state = { rpg: { schemaVersion: 0, player: { name: 'Elara' } } };
  const result = loadLibrary().bobInitializeRpgState(state);
  assert.equal(result.ok, true);
  assert.equal(result.migrated, true);
  assert.equal(state.rpg.schemaVersion, 1);
  assert.equal(state.rpg.player.name, 'Elara');
  assert.deepEqual(plain(state.rpg.world), {});
});

test('version 1 initialization is idempotent', () => {
  const state = { rpg: { schemaVersion: 1, player: { name: 'Elara' } } };
  const sandbox = loadLibrary();
  const first = sandbox.bobInitializeRpgState(state);
  const afterFirst = JSON.stringify(state.rpg);
  const second = sandbox.bobInitializeRpgState(state);

  assert.equal(first.ok, true);
  assert.equal(first.changed, true);
  assert.equal(first.migrated, false);
  assert.equal(second.ok, true);
  assert.equal(second.changed, false);
  assert.equal(second.migrated, false);
  assert.equal(JSON.stringify(state.rpg), afterFirst);
});

test('repairs malformed domain containers under supported schema v1', () => {
  const state = {
    rpg: {
      schemaVersion: 1,
      player: { name: 'Elara' },
      world: null,
      entities: ['invalid'],
      inventory: { items: ['kept'] },
      quests: false,
      reality: { inscriptions: ['kept inscription'] },
      customExtension: 'preserve'
    }
  };
  const result = loadLibrary().bobInitializeRpgState(state);

  assert.equal(result.ok, true);
  assert.equal(result.changed, true);
  assert.equal(state.rpg.schemaVersion, 1);
  assert.equal(state.rpg.player.name, 'Elara');
  assert.deepEqual(plain(state.rpg.world), {});
  assert.deepEqual(plain(state.rpg.entities), {});
  assert.deepEqual(plain(state.rpg.quests), {});
  assert.deepEqual(plain(state.rpg.inventory), { items: ['kept'] });
  assert.deepEqual(plain(state.rpg.reality), { inscriptions: ['kept inscription'] });
  assert.equal(state.rpg.customExtension, 'preserve');
});

test('does not mutate any part of a future-version RPG state', () => {
  const state = {
    rpg: {
      schemaVersion: 2,
      player: { name: 'Future Elara', futureField: { nested: true } },
      world: { futureWorldShape: ['do not touch'] },
      extension: 99
    },
    memory: { context: 'preserve platform state' }
  };
  const before = JSON.stringify(state);
  const result = loadLibrary().bobInitializeRpgState(state);

  assert.equal(result.ok, false);
  assert.equal(result.changed, false);
  assert.equal(result.reason, 'unsupported-future-schema');
  assert.equal(result.schemaVersion, 2);
  assert.equal(JSON.stringify(state), before);
});

test('rejects invalid schema versions without mutating the RPG state', () => {
  for (const invalidVersion of [null, '1', 1.5, -1, true]) {
    const state = { rpg: { schemaVersion: invalidVersion, player: { name: 'Elara' } } };
    const before = JSON.stringify(state);
    const result = loadLibrary().bobInitializeRpgState(state);
    assert.equal(result.ok, false, `expected rejection for ${String(invalidVersion)}`);
    assert.equal(result.changed, false);
    assert.equal(result.reason, 'invalid-schema-version');
    assert.equal(JSON.stringify(state), before);
  }
});

test('preserves unknown extension keys during unversioned migration', () => {
  const state = {
    rpg: {
      player: {}, world: {},
      customDomain: { nested: { keep: 'yes' } },
      customFlag: true
    }
  };
  const result = loadLibrary().bobInitializeRpgState(state);
  assert.equal(result.ok, true);
  assert.equal(state.rpg.schemaVersion, 1);
  assert.deepEqual(plain(state.rpg.customDomain), { nested: { keep: 'yes' } });
  assert.equal(state.rpg.customFlag, true);
});

test('returns safe failure for non-object platform state', () => {
  const result = loadLibrary().bobInitializeRpgState(null);
  assert.equal(result.ok, false);
  assert.equal(result.changed, false);
  assert.equal(result.reason, 'invalid-platform-state');
});

test('replaces an invalid RPG root but preserves platform-owned state', () => {
  const memory = { context: 'unchanged' };
  const state = { rpg: 'corrupt', memory, message: 'hello', placeholders: [] };
  const result = loadLibrary().bobInitializeRpgState(state);

  assert.equal(result.ok, true);
  assert.equal(result.created, true);
  assert.equal(state.rpg.schemaVersion, 1);
  assert.equal(state.memory, memory);
  assert.equal(state.memory.context, 'unchanged');
  assert.equal(state.message, 'hello');
  assert.deepEqual(state.placeholders, []);
});

test('Input modifier initializes versioned state and leaves player text unchanged', () => {
  const logs = [];
  const state = { memory: { context: 'test' } };
  const sandbox = loadLibrary({
    state,
    text: 'player action',
    log: (value) => logs.push(value)
  });
  const returned = vm.runInContext(inputSource, sandbox, { filename: 'Input.js' });

  assert.equal(returned.text, 'player action');
  assert.equal(returned.stop, undefined);
  assert.equal(state.rpg.schemaVersion, 1);
  assert.equal(state.memory.context, 'test');
  assert.deepEqual(logs, []);
});

// BOB-008 validation-helper tests.
test('bobHasOwn accepts own properties and rejects inherited properties', () => {
  const sandbox = loadLibrary();
  const object = Object.create({ inherited: 'no' });
  object.own = 'yes';
  assert.equal(sandbox.bobHasOwn(object, 'own'), true);
  assert.equal(sandbox.bobHasOwn(object, 'inherited'), false);
  assert.equal(sandbox.bobHasOwn([], 'length'), false);
  assert.equal(sandbox.bobHasOwn(null, 'x'), false);
});

test('bobIsNonEmptyString accepts text but rejects empty, whitespace, and non-strings', () => {
  const sandbox = loadLibrary();
  assert.equal(sandbox.bobIsNonEmptyString(' Book '), true);
  assert.equal(sandbox.bobIsNonEmptyString(''), false);
  assert.equal(sandbox.bobIsNonEmptyString('   '), false);
  assert.equal(sandbox.bobIsNonEmptyString(12), false);
  assert.equal(sandbox.bobIsNonEmptyString(null), false);
});

test('bobIsFiniteNumber rejects coercible and non-finite values', () => {
  const sandbox = loadLibrary();
  assert.equal(sandbox.bobIsFiniteNumber(0), true);
  assert.equal(sandbox.bobIsFiniteNumber(-2.5), true);
  assert.equal(sandbox.bobIsFiniteNumber(NaN), false);
  assert.equal(sandbox.bobIsFiniteNumber(Infinity), false);
  assert.equal(sandbox.bobIsFiniteNumber('12'), false);
  assert.equal(sandbox.bobIsFiniteNumber(true), false);
});

test('bobIsSafeIntegerInRange accepts inclusive boundaries and rejects invalid values/bounds', () => {
  const sandbox = loadLibrary();
  assert.equal(sandbox.bobIsSafeIntegerInRange(0, 0, 5), true);
  assert.equal(sandbox.bobIsSafeIntegerInRange(5, 0, 5), true);
  assert.equal(sandbox.bobIsSafeIntegerInRange(6, 0, 5), false);
  assert.equal(sandbox.bobIsSafeIntegerInRange(1.5, 0, 5), false);
  assert.equal(sandbox.bobIsSafeIntegerInRange('2', 0, 5), false);
  assert.equal(sandbox.bobIsSafeIntegerInRange(2, 3, 1), false);
  assert.equal(sandbox.bobIsSafeIntegerInRange(2, 0.5, 5), false);
});

test('bobReadOwnString trims valid text and rejects missing, inherited, empty, wrong-type, and overlong values', () => {
  const sandbox = loadLibrary();
  const record = Object.create({ inherited: 'not readable' });
  record.name = '  Elara  ';
  record.empty = '   ';
  record.long = '12345';
  record.number = 123;

  assert.equal(sandbox.bobReadOwnString(record, 'name', 10), 'Elara');
  assert.equal(sandbox.bobReadOwnString(record, 'long', 4), null);
  assert.equal(sandbox.bobReadOwnString(record, 'empty'), null);
  assert.equal(sandbox.bobReadOwnString(record, 'number'), null);
  assert.equal(sandbox.bobReadOwnString(record, 'missing'), null);
  assert.equal(sandbox.bobReadOwnString(record, 'inherited'), null);
  assert.equal(sandbox.bobReadOwnString(record, 'name', 0), null);
  assert.equal(record.name, '  Elara  ');
});

test('bobReadOwnInteger accepts zero and boundaries without coercion or clamping', () => {
  const sandbox = loadLibrary();
  const record = { hp: 0, gold: 10, decimal: 1.5, text: '10', negative: -1, tooHigh: 11 };

  assert.equal(sandbox.bobReadOwnInteger(record, 'hp', 0, 10), 0);
  assert.equal(sandbox.bobReadOwnInteger(record, 'gold', 0, 10), 10);
  assert.equal(sandbox.bobReadOwnInteger(record, 'decimal', 0, 10), null);
  assert.equal(sandbox.bobReadOwnInteger(record, 'text', 0, 10), null);
  assert.equal(sandbox.bobReadOwnInteger(record, 'negative', 0, 10), null);
  assert.equal(sandbox.bobReadOwnInteger(record, 'tooHigh', 0, 10), null);
  assert.equal(sandbox.bobReadOwnInteger(record, 'missing', 0, 10), null);
  assert.equal(sandbox.bobReadOwnInteger(record, 'hp', 5, 1), null);
  assert.deepEqual(plain(record), { hp: 0, gold: 10, decimal: 1.5, text: '10', negative: -1, tooHigh: 11 });
});

process.stdout.write(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exitCode = 1;
