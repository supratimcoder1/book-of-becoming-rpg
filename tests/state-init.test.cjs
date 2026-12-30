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

function test(name, fn) {
  try {
    fn();
    process.stdout.write(`PASS ${name}\n`);
  } catch (error) {
    process.stderr.write(`FAIL ${name}\n${error.stack}\n`);
    process.exitCode = 1;
  }
}

test('creates missing RPG namespace and all V0.1 domain containers', () => {
  const state = { memory: { context: 'keep me' }, placeholders: [{ question: 'class', answer: 'Cleric' }] };
  const sandbox = loadLibrary();
  const result = sandbox.bobInitializeRpgState(state);

  assert.equal(result.ok, true);
  assert.equal(result.changed, true);
  assert.equal(result.created, true);
  assert.deepEqual(JSON.parse(JSON.stringify(state.rpg)), {
    player: {}, world: {}, entities: {}, inventory: {}, quests: {}, reality: {}
  });
  assert.equal(state.memory.context, 'keep me');
  assert.equal(state.placeholders[0].answer, 'Cleric');
});

test('repeated initialization is idempotent', () => {
  const state = {};
  const sandbox = loadLibrary();
  sandbox.bobInitializeRpgState(state);
  const before = JSON.stringify(state.rpg);
  const result = sandbox.bobInitializeRpgState(state);

  assert.equal(result.ok, true);
  assert.equal(result.changed, false);
  assert.equal(result.created, false);
  assert.equal(JSON.stringify(state.rpg), before);
});

test('preserves populated known containers and unknown extension keys', () => {
  const state = {
    rpg: {
      player: { name: 'Elara', custom: { marker: 7 } },
      world: { currentLocationId: 'loc-001' },
      customExtension: { enabled: true }
    }
  };
  const playerRef = state.rpg.player;
  const worldRef = state.rpg.world;
  const sandbox = loadLibrary();
  const result = sandbox.bobInitializeRpgState(state);

  assert.equal(result.ok, true);
  assert.equal(result.changed, true); // Four missing domain containers were added.
  assert.equal(state.rpg.player, playerRef);
  assert.equal(state.rpg.world, worldRef);
  assert.equal(state.rpg.player.name, 'Elara');
  assert.equal(state.rpg.world.currentLocationId, 'loc-001');
  assert.deepEqual(state.rpg.customExtension, { enabled: true });
  for (const key of ['entities', 'inventory', 'quests', 'reality']) {
    assert.equal(JSON.stringify(state.rpg[key]), '{}');
  }
});

test('repairs malformed known containers without replacing valid data', () => {
  const state = {
    unrelated: 'untouched',
    rpg: {
      player: { name: 'Elara' },
      world: null,
      entities: ['not', 'an object'],
      inventory: { items: ['old item'] },
      quests: false,
      reality: { inscriptions: ['existing inscription'] },
      extensionValue: 42
    }
  };
  const sandbox = loadLibrary();
  const result = sandbox.bobInitializeRpgState(state);

  assert.equal(result.ok, true);
  assert.equal(result.changed, true);
  assert.equal(JSON.stringify(state.rpg.world), '{}');
  assert.equal(JSON.stringify(state.rpg.entities), '{}');
  assert.equal(JSON.stringify(state.rpg.quests), '{}');
  assert.equal(state.rpg.player.name, 'Elara');
  assert.deepEqual(state.rpg.inventory.items, ['old item']);
  assert.deepEqual(state.rpg.reality.inscriptions, ['existing inscription']);
  assert.equal(state.rpg.extensionValue, 42);
  assert.equal(state.unrelated, 'untouched');
});

test('replaces an invalid RPG root but preserves unrelated platform state', () => {
  const memory = { context: 'unchanged' };
  const state = { rpg: 'corrupt', memory, message: 'hello', custom: 9 };
  const sandbox = loadLibrary();
  const result = sandbox.bobInitializeRpgState(state);

  assert.equal(result.ok, true);
  assert.equal(result.created, true);
  assert.equal(state.memory, memory);
  assert.equal(state.memory.context, 'unchanged');
  assert.equal(state.message, 'hello');
  assert.equal(state.custom, 9);
  assert.equal(typeof state.rpg.player, 'object');
});

test('returns a safe failure for a non-object platform state', () => {
  const sandbox = loadLibrary();
  const result = sandbox.bobInitializeRpgState(null);
  assert.equal(result.ok, false);
  assert.equal(result.changed, false);
  assert.equal(result.reason, 'invalid-platform-state');
});

test('Input modifier initializes RPG state and returns input unchanged', () => {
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
  assert.deepEqual(JSON.parse(JSON.stringify(state.rpg)), {
    player: {}, world: {}, entities: {}, inventory: {}, quests: {}, reality: {}
  });
  assert.equal(state.memory.context, 'test');
  assert.deepEqual(logs, []);
});
