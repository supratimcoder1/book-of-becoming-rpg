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

function plain(value) { return JSON.parse(JSON.stringify(value)); }
let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; process.stdout.write(`PASS ${name}\n`); }
  catch (error) { failed += 1; process.stderr.write(`FAIL ${name}\n${error.stack}\n`); }
}

test('creates a fresh V2 RPG root and all persistent domain tables', () => {
  const state = { memory: { context: 'keep me' }, placeholders: [{ answer: 'Cleric' }] };
  const result = loadLibrary().bobInitializeRpgState(state);
  assert.equal(result.ok, true);
  assert.equal(result.created, true);
  assert.equal(result.schemaVersion, 2);
  assert.deepEqual(plain(state.rpg.entities.people), {});
  assert.deepEqual(plain(state.rpg.entities.counters), {});
  assert.deepEqual(plain(state.rpg.world.objects), {});
  assert.deepEqual(plain(state.rpg.world.counters), {});
  assert.deepEqual(plain(state.rpg.reality.records), {});
  assert.deepEqual(plain(state.rpg.reality.inscriptions), {});
  assert.deepEqual(plain(state.rpg.reality.counters), {});
  assert.deepEqual(plain(state.rpg.runtime), {});
  assert.equal(state.memory.context, 'keep me');
  assert.equal(state.placeholders[0].answer, 'Cleric');
});

test('migrates an unversioned BOB-006 root to V2 and preserves domain data', () => {
  const state = { rpg: { player: { name: 'Elara' }, world: { currentLocationId: 'loc-1' }, custom: { keep: true } } };
  const playerRef = state.rpg.player;
  const result = loadLibrary().bobInitializeRpgState(state);
  assert.equal(result.ok, true);
  assert.equal(result.migrated, true);
  assert.equal(state.rpg.schemaVersion, 2);
  assert.equal(state.rpg.player, playerRef);
  assert.equal(state.rpg.player.name, 'Elara');
  assert.equal(state.rpg.world.currentLocationId, 'loc-1');
  assert.deepEqual(plain(state.rpg.custom), { keep: true });
});

test('migrates explicit V0 and V1 saves to V2', () => {
  for (const version of [0, 1]) {
    const state = { rpg: { schemaVersion: version, player: { name: 'Elara' }, entities: { custom: true } } };
    const result = loadLibrary().bobInitializeRpgState(state);
    assert.equal(result.ok, true);
    assert.equal(result.schemaVersion, 2);
    assert.equal(state.rpg.schemaVersion, 2);
    assert.equal(state.rpg.player.name, 'Elara');
    assert.equal(state.rpg.entities.custom, true);
    assert.deepEqual(plain(state.rpg.entities.people), {});
  }
});

test('preserves already-created V2 nested records and is idempotent', () => {
  const state = { rpg: { schemaVersion: 2, entities: { people: { 'ent-1': { name: 'Mira' } }, counters: { person: 1 } } } };
  const first = loadLibrary().bobInitializeRpgState(state);
  const afterFirst = JSON.stringify(state.rpg);
  const second = loadLibrary().bobInitializeRpgState(state);
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.equal(second.changed, false);
  assert.equal(JSON.stringify(state.rpg), afterFirst);
  assert.equal(state.rpg.entities.people['ent-1'].name, 'Mira');
  assert.equal(state.rpg.entities.counters.person, 1);
});

test('repairs malformed V2 nested containers without damaging valid siblings', () => {
  const state = { rpg: { schemaVersion: 2, entities: { people: ['bad'], counters: { person: 4 }, extension: 'keep' }, world: { objects: { 'obj-1': { name: 'Bike' } }, counters: null } } };
  const result = loadLibrary().bobInitializeRpgState(state);
  assert.equal(result.ok, true);
  assert.deepEqual(plain(state.rpg.entities.people), {});
  assert.equal(state.rpg.entities.counters.person, 4);
  assert.equal(state.rpg.entities.extension, 'keep');
  assert.equal(state.rpg.world.objects['obj-1'].name, 'Bike');
  assert.deepEqual(plain(state.rpg.world.counters), {});
});

test('rejects future schema without any mutation', () => {
  const state = { rpg: { schemaVersion: 3, futureShape: { keep: true }, entities: 'future' }, memory: { context: 'keep' } };
  const before = JSON.stringify(state);
  const result = loadLibrary().bobInitializeRpgState(state);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'unsupported-future-schema');
  assert.equal(JSON.stringify(state), before);
});

test('rejects invalid schema versions without mutation', () => {
  for (const value of [null, '2', 2.5, -1, true]) {
    const state = { rpg: { schemaVersion: value, player: { name: 'Elara' } } };
    const before = JSON.stringify(state);
    const result = loadLibrary().bobInitializeRpgState(state);
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'invalid-schema-version');
    assert.equal(JSON.stringify(state), before);
  }
});

test('repairs invalid RPG root without changing platform-owned state', () => {
  const memory = { context: 'unchanged' };
  const state = { rpg: 'corrupt', memory, message: 'hello', placeholders: [] };
  const result = loadLibrary().bobInitializeRpgState(state);
  assert.equal(result.ok, true);
  assert.equal(result.created, true);
  assert.equal(state.rpg.schemaVersion, 2);
  assert.equal(state.memory, memory);
  assert.equal(state.message, 'hello');
});

test('Input captures an explicit Book instruction but leaves ordinary actions alone', () => {
  const state = {};
  const sandbox = loadLibrary({ state, text: 'I open the Book and write: Mira appears beside me.', info: { actionCount: 4 } });
  const result = vm.runInContext(inputSource, sandbox, { filename: 'Input.js' });
  assert.equal(result.text, 'I open the Book and write: Mira appears beside me.');
  assert.equal(state.rpg.runtime.pendingInscription.actionCount, 4);
  assert.match(state.rpg.runtime.pendingInscription.actionText, /Mira/);

  const ordinary = loadLibrary({ state, text: 'I ask Mira how her day is going.', info: { actionCount: 5 } });
  vm.runInContext(inputSource, ordinary, { filename: 'Input.js' });
  assert.equal(Object.prototype.hasOwnProperty.call(state.rpg.runtime, 'pendingInscription'), false);
});

process.stdout.write(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exitCode = 1;
