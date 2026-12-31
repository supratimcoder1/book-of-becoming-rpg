'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const librarySource = fs.readFileSync(path.join(root, 'src', 'Library.js'), 'utf8');
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(librarySource, sandbox, { filename: 'Library.js' });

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

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

test('allocates sequential deterministic IDs from a missing counter', () => {
  const counters = {};
  const first = sandbox.bobAllocateId(counters, 'entity', 'ent');
  const second = sandbox.bobAllocateId(counters, 'entity', 'ent');
  assert.deepEqual(plain(first), { ok: true, id: 'ent-000001', value: 1, reason: null });
  assert.deepEqual(plain(second), { ok: true, id: 'ent-000002', value: 2, reason: null });
  assert.equal(counters.entity, 2);
});

test('keeps independent counters and prefixes independent', () => {
  const counters = {};
  const entity = sandbox.bobAllocateId(counters, 'entity', 'ent');
  const inscription = sandbox.bobAllocateId(counters, 'inscription', 'ins');
  const item = sandbox.bobAllocateId(counters, 'item', 'obj');
  assert.equal(entity.id, 'ent-000001');
  assert.equal(inscription.id, 'ins-000001');
  assert.equal(item.id, 'obj-000001');
  assert.deepEqual(plain(counters), { entity: 1, inscription: 1, item: 1 });
});

test('uses six digits as a minimum width and expands naturally', () => {
  const counters = { inscription: 999999 };
  const result = sandbox.bobAllocateId(counters, 'inscription', 'ins');
  assert.equal(result.id, 'ins-1000000');
  assert.equal(result.value, 1000000);
  assert.equal(counters.inscription, 1000000);
});

test('ignores inherited counter values and creates an own counter', () => {
  const counters = Object.create({ entity: 40 });
  const result = sandbox.bobAllocateId(counters, 'entity', 'ent');
  assert.equal(result.id, 'ent-000001');
  assert.equal(Object.prototype.hasOwnProperty.call(counters, 'entity'), true);
  assert.equal(counters.entity, 1);
});

test('rejects invalid stored counter values without mutation', () => {
  for (const value of [-1, 1.5, '7', null, true, Number.MAX_SAFE_INTEGER + 1]) {
    const counters = { entity: value };
    const before = JSON.stringify(counters);
    const result = sandbox.bobAllocateId(counters, 'entity', 'ent');
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'invalid-counter-value');
    assert.equal(JSON.stringify(counters), before);
  }
});

test('rejects exhausted counters without mutation', () => {
  const counters = { entity: Number.MAX_SAFE_INTEGER };
  const before = JSON.stringify(counters);
  const result = sandbox.bobAllocateId(counters, 'entity', 'ent');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'counter-exhausted');
  assert.equal(JSON.stringify(counters), before);
});

test('rejects invalid counter records, keys, and prefixes without mutation', () => {
  assert.equal(sandbox.bobAllocateId(null, 'entity', 'ent').reason, 'invalid-counter-record');
  const counters = {};
  const before = JSON.stringify(counters);
  assert.equal(sandbox.bobAllocateId(counters, '', 'ent').reason, 'invalid-counter-key');
  assert.equal(sandbox.bobAllocateId(counters, 'bad key', 'ent').reason, 'invalid-counter-key');
  assert.equal(sandbox.bobAllocateId(counters, 'entity', 'Entity').reason, 'invalid-id-prefix');
  assert.equal(sandbox.bobAllocateId(counters, 'entity', 'bad prefix').reason, 'invalid-id-prefix');
  assert.equal(JSON.stringify(counters), before);
});

test('accepts a persisted non-zero counter and continues rather than restarting', () => {
  const counters = { entity: 73 };
  const result = sandbox.bobAllocateId(counters, 'entity', 'ent');
  assert.equal(result.id, 'ent-000074');
  assert.equal(counters.entity, 74);
});

test('leaves schema version and unrelated counter namespaces alone', () => {
  const rpg = {
    schemaVersion: 2,
    entities: { existing: true },
    reality: { existing: true },
    counters: { unrelated: 8 }
  };
  const result = sandbox.bobAllocateId(rpg.counters, 'entity', 'ent');
  assert.equal(result.id, 'ent-000001');
  assert.equal(rpg.schemaVersion, 2);
  assert.deepEqual(plain(rpg.entities), { existing: true });
  assert.deepEqual(plain(rpg.reality), { existing: true });
  assert.equal(rpg.counters.unrelated, 8);
});

test('allocation is deterministic for identical initial counter snapshots', () => {
  const a = { object: 12 };
  const b = { object: 12 };
  const first = sandbox.bobAllocateId(a, 'object', 'obj');
  const second = sandbox.bobAllocateId(b, 'object', 'obj');
  assert.equal(first.id, second.id);
  assert.equal(first.value, second.value);
  assert.deepEqual(plain(a), plain(b));
});

process.stdout.write(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exitCode = 1;
