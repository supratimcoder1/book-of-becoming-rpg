'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const librarySource = fs.readFileSync(path.join(root, 'src', 'Library.js'), 'utf8');
const hookSources = {
  Input: fs.readFileSync(path.join(root, 'src', 'Input.js'), 'utf8'),
  Context: fs.readFileSync(path.join(root, 'src', 'Context.js'), 'utf8'),
  Output: fs.readFileSync(path.join(root, 'src', 'Output.js'), 'utf8')
};
const START = '[[BOB_EVENT_V1]]';
const END = '[[/BOB_EVENT_V1]]';

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; process.stdout.write(`PASS ${name}\n`); }
  catch (error) { failed += 1; process.stderr.write(`FAIL ${name}\n${error.stack}\n`); }
}
function plain(value) { return JSON.parse(JSON.stringify(value)); }
function eventBlock(event) { return `${START}\n${JSON.stringify(event)}\n${END}`; }
function runHook(name, options = {}) {
  const logs = options.logs || [];
  const cards = options.storyCards || [];
  const sandbox = {
    state: options.state || {},
    text: options.text === undefined ? '' : options.text,
    info: options.info || { actionCount: 1, characters: [], useCacheEfficient: false },
    history: options.history || [],
    storyCards: cards,
    log: value => logs.push(value),
    addStoryCard: (keys, entry, type, title, description) => {
      cards.push({ id: `card-${cards.length + 1}`, keys, entry, type, title, description });
      return cards.length;
    },
    updateStoryCard: (index, keys, entry, type, title, description) => {
      Object.assign(cards[index], { keys, entry, type, title, description });
    },
    removeStoryCard: index => cards.splice(index, 1)
  };
  vm.createContext(sandbox);
  vm.runInContext(librarySource, sandbox, { filename: 'Library.js' });
  const result = vm.runInContext(hookSources[name], sandbox, { filename: `${name}.js` });
  return { result, state: sandbox.state, storyCards: cards, logs, sandbox };
}

function initializedState() {
  const state = {};
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(librarySource, sandbox);
  const result = sandbox.bobInitializeRpgState(state);
  assert.equal(result.ok, true);
  return state;
}

test('creates a persistent person with open-ended profile data and no ability whitelist', () => {
  const state = initializedState();
  const input = runHook('Input', { state, text: 'I open the Book and write: Mira appears beside me.', info: { actionCount: 1 } });
  assert.ok(state.rpg.runtime.pendingInscription);
  const event = {
    version: 1, operation: 'create', kind: 'person', name: 'Mira',
    summary: 'A silver-haired surgeon appears beside the player.', location: 'beside the player',
    profile: {
      appearance: { hair: 'silver', eyes: 'green' },
      personality: ['curious', 'direct', 'compassionate'],
      skills: ['surgery', 'diagnostics'],
      powers: ['healing any injury', 'chronal perception'],
      inventedCapability: { name: 'Thread Sight', description: 'Sees causal links.' },
      memories: ['Remembers being created by the Book.']
    }
  };
  const cards = [];
  const response = `The ink glows. A woman with silver hair steps into the room.\n${eventBlock(event)}`;
  const output = runHook('Output', { state, text: response, info: { actionCount: 1 }, storyCards: cards });
  const people = Object.values(state.rpg.entities.people);
  assert.equal(people.length, 1);
  assert.equal(people[0].id, 'ent-000001');
  assert.equal(people[0].profile.inventedCapability.name, 'Thread Sight');
  assert.equal(people[0].profile.powers.length, 2);
  assert.equal(people[0].status, 'present');
  assert.equal(Object.keys(state.rpg.reality.inscriptions).length, 1);
  assert.equal(output.result.text.includes(START), false);
  assert.match(output.result.text, /silver hair/);
  assert.equal(cards.length, 1);
  assert.match(cards[0].entry, /Thread Sight/);
  assert.equal(Object.prototype.hasOwnProperty.call(state.rpg.runtime, 'pendingInscription'), false);
});

test('creates a person from compact bare JSON output with empty-array preamble', () => {
  const state = initializedState();
  const cards = [];

  runHook('Input', {
    state,
    text: 'I open the Book and write: Mira appears beside me. She has silver hair, a calm personality, exceptional surgical skill and the power to heal any injury.',
    info: { actionCount: 1 }
  });

  const raw = `[]
{"version":1,"operation":"create","kind":"person","name":"Mira"}`;

  const response = runHook('Output', {
    state,
    text: raw,
    info: { actionCount: 1 },
    storyCards: cards
  });

  assert.match(response.result.text, /Mira appears nearby/);
  assert.equal(response.result.text.includes('"version"'), false);

  const people = Object.values(state.rpg.entities.people);

  assert.equal(people.length, 1);
  assert.equal(people[0].name, 'Mira');
  assert.equal(people[0].id, 'ent-000001');
  assert.equal(
    people[0].sourceInstruction,
    'I open the Book and write: Mira appears beside me. She has silver hair, a calm personality, exceptional surgical skill and the power to heal any injury.'
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(people[0].profile)),
    {}
  );

  assert.equal(cards.length, 1);
  assert.match(cards[0].entry, /silver hair/);
  assert.match(cards[0].entry, /calm personality/);
  assert.match(cards[0].entry, /exceptional surgical skill/);
  assert.match(cards[0].entry, /heal any injury/);
  assert.ok(cards[0].entry.length <= 2000);
  assert.equal(Object.keys(state.rpg.reality.inscriptions).length, 1);

  assert.equal(
    Object.prototype.hasOwnProperty.call(
      state.rpg.runtime,
      'pendingInscription'
    ),
    false
  );
});

test('rejects truncated bare JSON while preserving the pending inscription', () => {
  const state = initializedState();
  const logs = [];

  runHook('Input', {
    state,
    text: 'I open the Book and write: A person named Mira appears.',
    info: { actionCount: 1 }
  });

  const response = runHook('Output', {
    state,
    text: '[]\n{"version":1,"operation":"create","kind":"person","name":"Mira","summary":"A silver-haired surgeon',
    info: { actionCount: 1 },
    logs
  });

  assert.match(response.result.text, /No change has been made/);
  assert.equal(Object.keys(state.rpg.entities.people).length, 0);
  assert.equal(Object.keys(state.rpg.reality.inscriptions).length, 0);
  assert.ok(state.rpg.runtime.pendingInscription);
  assert.equal(state.rpg.runtime.pendingInscription.failedAttempts, 1);
  assert.equal(
    state.rpg.runtime.pendingInscription.lastFailureReason,
    'invalid-event-json'
  );
  assert.equal(logs[0].event, 'inscription-parse-diagnostic');
  assert.ok(logs[0].parseError);
  assert.equal(logs[0].rawLength, logs[0].rawPreview.length);
  assert.equal(JSON.parse(logs[0].rawEscaped), logs[0].rawPreview);
});

test('creates a non-living object with properties and functions but no NPC profile', () => {
  const state = initializedState();
  runHook('Input', { state, text: 'I write in the Book that a red motorcycle appears in the driveway.', info: { actionCount: 2 } });
  const event = {
    version: 1, operation: 'create', kind: 'object', name: 'Red Motorcycle',
    summary: 'A red sport motorcycle appears in the driveway.', location: 'driveway',
    properties: { colour: 'red', model: 'Ducati', registration: 'registered to the player' },
    functions: { starts: 'electric ignition', operation: 'fully functional' },
    condition: 'new'
  };
  const output = runHook('Output', { state, text: `The motorcycle materialises.\n${eventBlock(event)}`, info: { actionCount: 2 } });
  const objects = Object.values(state.rpg.world.objects);
  assert.equal(objects.length, 1);
  assert.equal(objects[0].id, 'obj-000001');
  assert.equal(objects[0].properties.model, 'Ducati');
  assert.equal(objects[0].functions.operation, 'fully functional');
  assert.equal(objects[0].condition, 'new');
  assert.equal(Object.prototype.hasOwnProperty.call(objects[0], 'profile'), false);
  assert.match(output.result.text, /motorcycle materialises/);
});

test('records a generic reality change without restricting the Book to people and objects', () => {
  const state = initializedState();
  runHook('Input', { state, text: 'I inscribe in the Book that gravity no longer affects this room.', info: { actionCount: 3 } });
  const event = { version: 1, operation: 'create', kind: 'reality_change', name: 'Local gravity alteration', summary: 'Gravity no longer affects this room.', details: { scope: 'this room', rule: 'gravity does not apply' } };
  runHook('Output', { state, text: eventBlock(event), info: { actionCount: 3 } });
  const changes = Object.values(state.rpg.reality.records);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].details.rule, 'gravity does not apply');
  assert.equal(changes[0].status, 'present');
});

test('updates an NPC profile by ID and preserves unspecified skills and powers', () => {
  const state = initializedState();
  runHook('Input', { state, text: 'I write in the Book: A person named Mira appears.', info: { actionCount: 1 } });
  runHook('Output', { state, text: eventBlock({ version: 1, operation: 'create', kind: 'person', name: 'Mira', profile: { skills: ['surgery'], powers: ['healing'], personality: 'calm' } }), info: { actionCount: 1 } });
  const id = Object.keys(state.rpg.entities.people)[0];
  runHook('Input', { state, text: 'I write in the Book that Mira also gains telepathy.', info: { actionCount: 2 } });
  runHook('Output', { state, text: eventBlock({ version: 1, operation: 'update', kind: 'person', targetId: id, patch: { profile: { powers: ['telepathy'], newTrait: 'can read surface thoughts' } } }), info: { actionCount: 2 } });
  const mira = state.rpg.entities.people[id];
  assert.deepEqual(plain(mira.profile.skills), ['surgery']);
  assert.deepEqual(plain(mira.profile.powers), ['telepathy']);
  assert.equal(mira.profile.personality, 'calm');
  assert.equal(mira.profile.newTrait, 'can read surface thoughts');
  assert.equal(mira.updatedAtAction, 2);
});

test('updates object properties without replacing unrelated properties', () => {
  const state = initializedState();
  runHook('Input', { state, text: 'I write in the Book that a motorcycle appears.', info: { actionCount: 1 } });
  runHook('Output', { state, text: eventBlock({ version: 1, operation: 'create', kind: 'object', name: 'Motorcycle', properties: { colour: 'red', model: 'A' }, functions: { ignition: true } }), info: { actionCount: 1 } });
  const id = Object.keys(state.rpg.world.objects)[0];
  runHook('Input', { state, text: 'I write in the Book that the motorcycle becomes blue.', info: { actionCount: 2 } });
  runHook('Output', { state, text: eventBlock({ version: 1, operation: 'update', kind: 'object', targetId: id, patch: { properties: { colour: 'blue' } } }), info: { actionCount: 2 } });
  assert.equal(state.rpg.world.objects[id].properties.colour, 'blue');
  assert.equal(state.rpg.world.objects[id].properties.model, 'A');
  assert.equal(state.rpg.world.objects[id].functions.ignition, true);
});

test('removes a created person but keeps a tombstone in the registry and ledger', () => {
  const state = initializedState();
  const cards = [];
  runHook('Input', { state, text: 'I write in the Book that Mira appears.', info: { actionCount: 1 } });
  runHook('Output', { state, text: eventBlock({ version: 1, operation: 'create', kind: 'person', name: 'Mira', profile: { personality: 'brave' } }), info: { actionCount: 1 }, storyCards: cards });
  const id = Object.keys(state.rpg.entities.people)[0];
  assert.equal(cards.length, 1);
  runHook('Input', { state, text: 'I write in the Book that Mira disappears permanently.', info: { actionCount: 2 } });
  const result = runHook('Output', { state, text: `Mira vanishes.\n${eventBlock({ version: 1, operation: 'remove', kind: 'person', targetId: id })}`, info: { actionCount: 2 }, storyCards: cards });
  assert.equal(state.rpg.entities.people[id].status, 'removed');
  assert.equal(state.rpg.entities.people[id].removedAtAction, 2);
  assert.equal(Object.keys(state.rpg.reality.inscriptions).length, 2);
  assert.equal(cards.length, 0);
  assert.equal(result.result.text.includes(START), false);
});

test('rejects an unknown or ambiguous update target atomically', () => {
  const state = initializedState();
  runHook('Input', { state, text: 'I write in the Book that Mira gains flight.', info: { actionCount: 1 } });
  const before = JSON.stringify(state.rpg);
  const response = runHook('Output', { state, text: eventBlock({ version: 1, operation: 'update', kind: 'person', targetId: 'ent-999999', patch: { profile: { powers: ['flight'] } } }), info: { actionCount: 1 } });
  assert.match(response.result.text, /could not be safely applied/);
  assert.equal(JSON.stringify(state.rpg.entities.people), JSON.stringify({}));
  assert.equal(JSON.stringify(state.rpg.reality.inscriptions), JSON.stringify({}));
  assert.ok(state.rpg.runtime.pendingInscription);
  assert.equal(state.rpg.runtime.pendingInscription.failedAttempts, 1);
  assert.notEqual(JSON.stringify(state.rpg), before);
});

test('rejects unsafe prototype keys and over-deep JSON profile data without applying changes', () => {
  const state = initializedState();
  runHook('Input', { state, text: 'I write in the Book that a person named Mira appears.', info: { actionCount: 1 } });
  const raw = `${START}{"version":1,"operation":"create","kind":"person","name":"Mira","profile":{"__proto__":{"polluted":true}}}${END}`;
  const result = runHook('Output', { state, text: raw, info: { actionCount: 1 } });
  assert.match(result.result.text, /could not be safely applied/);
  assert.equal(Object.keys(state.rpg.entities.people).length, 0);
  assert.equal({}.polluted, undefined);

  runHook('Input', { state, text: 'I write in the Book that Mira appears.', info: { actionCount: 2 } });
  let deep = {};
  let cursor = deep;
  for (let i = 0; i < 15; i += 1) { cursor.child = {}; cursor = cursor.child; }
  const tooDeep = runHook('Output', { state, text: eventBlock({ version: 1, operation: 'create', kind: 'person', name: 'Deep', profile: deep }), info: { actionCount: 2 } });
  assert.match(tooDeep.result.text, /could not be safely applied/);
  assert.equal(Object.keys(state.rpg.entities.people).length, 0);
});


test('rejects ambiguous target names instead of changing an arbitrary person', () => {
  const state = initializedState();
  runHook('Input', { state, text: 'I write in the Book that Mira appears.', info: { actionCount: 1 } });
  runHook('Output', { state, text: eventBlock({ version: 1, operation: 'create', kind: 'person', name: 'Mira', profile: { personality: 'calm' } }), info: { actionCount: 1 } });
  runHook('Input', { state, text: 'I write in the Book that another Mira appears.', info: { actionCount: 2 } });
  runHook('Output', { state, text: eventBlock({ version: 1, operation: 'create', kind: 'person', name: 'Mira', profile: { personality: 'bold' } }), info: { actionCount: 2 } });
  runHook('Input', { state, text: 'I write in the Book that Mira gains flight.', info: { actionCount: 3 } });
  const result = runHook('Output', { state, text: eventBlock({ version: 1, operation: 'update', kind: 'person', targetName: 'Mira', patch: { profile: { powers: ['flight'] } } }), info: { actionCount: 3 } });
  assert.match(result.result.text, /could not be safely applied/);
  const people = Object.values(state.rpg.entities.people);
  assert.equal(people.length, 2);
  assert.equal(people.every(person => !person.profile.powers), true);
});

test('preserves pending inscription across failures and completes it on Retry', () => {
  const state = initializedState();

  const instruction =
    'I open the Book and write: A person named Mira appears beside me. She has silver hair, a calm personality, exceptional surgical skill and the power to heal any injury.';

  runHook('Input', {
    state,
    text: instruction,
    info: { actionCount: 4 }
  });

  // First generation fails to emit an event block.
  const first = runHook('Output', {
    state,
    text: 'Mira appears beside you.',
    info: { actionCount: 5 }
  });

  assert.match(first.result.text, /No change has been (?:applied|made)/);
  assert.equal(Object.keys(state.rpg.entities.people).length, 0);
  assert.equal(state.rpg.runtime.pendingInscription.actionText, instruction);
  assert.equal(state.rpg.runtime.pendingInscription.failedAttempts, 1);
  assert.equal(
    state.rpg.runtime.pendingInscription.lastFailureReason,
    'missing-event-block'
  );

  // A second failed generation must also preserve the original action.
  const malformedLogs = [];
  const malformed = runHook('Output', {
    state,
    text: `Narration.\n${START}{not-json}${END}`,
    info: { actionCount: 6 },
    logs: malformedLogs
  });

  assert.match(malformed.result.text, /No change has been (?:applied|made)/);
  assert.equal(Object.keys(state.rpg.entities.people).length, 0);
  assert.equal(state.rpg.runtime.pendingInscription.failedAttempts, 2);
  assert.equal(
    state.rpg.runtime.pendingInscription.lastFailureReason,
    'invalid-event-json'
  );
  assert.equal(malformedLogs[0].event, 'inscription-parse-diagnostic');
  assert.equal(malformedLogs[0].rawPreview, '{not-json}');
  assert.ok(malformedLogs[0].parseError);

  // Retry does not invoke Input. Context must recover the pending action.
  const context = runHook('Context', {
    state,
    text: 'Recent Story: The previous attempt could not be recorded.',
    history: [],
    info: {
      actionCount: 7,
      useCacheEfficient: true,
      maxChars: 12000
    }
  });

  assert.match(context.result.text, /EVENT HANDOFF/);
  assert.match(context.result.text, /exactly one compact, valid JSON object/i);
  assert.match(context.result.text, /RETRY:/);
  assert.ok(context.result.text.includes(instruction));

  // This retry emits a valid event before the visible narrative.
  const cards = [];
  const event = {
    version: 1,
    operation: 'create',
    kind: 'person',
    name: 'Mira',
    summary: 'A silver-haired surgeon appears beside the player.',
    location: 'beside the player',
    profile: {
      appearance: {
        hair: 'silver'
      },
      personality: 'calm and compassionate',
      skills: ['exceptional surgical skill'],
      powers: ['healing any injury']
    }
  };

  const successfulRetry = runHook('Output', {
    state,
    text: `${eventBlock(event)}\nMira materialises beside you.`,
    info: { actionCount: 8 },
    storyCards: cards
  });

  assert.equal(successfulRetry.result.text, 'Mira materialises beside you.');
  assert.equal(successfulRetry.result.text.includes(START), false);

  const people = Object.values(state.rpg.entities.people);
  assert.equal(people.length, 1);
  assert.equal(people[0].id, 'ent-000001');

  // The original player action count must survive all retries.
  assert.equal(people[0].createdAtAction, 4);
  assert.equal(
    state.rpg.reality.inscriptions['ins-000001'].actionCount,
    4
  );

  assert.equal(cards.length, 1);
  assert.match(cards[0].entry, /healing any injury/);

  // Clear only after the valid event has been applied.
  assert.equal(
    Object.prototype.hasOwnProperty.call(
      state.rpg.runtime,
      'pendingInscription'
    ),
    false
  );
});

test('a new ordinary player action clears a failed pending inscription', () => {
  const state = initializedState();

  runHook('Input', {
    state,
    text: 'I open the Book and write: Mira appears beside me.',
    info: { actionCount: 1 }
  });

  runHook('Output', {
    state,
    text: 'Mira appears beside you.',
    info: { actionCount: 1 }
  });

  assert.ok(state.rpg.runtime.pendingInscription);

  runHook('Input', {
    state,
    text: 'I look around my study.',
    info: { actionCount: 2 }
  });

  assert.equal(
    Object.prototype.hasOwnProperty.call(
      state.rpg.runtime,
      'pendingInscription'
    ),
    false
  );
});

test('captures complete quoted multiline inscription specifications', () => {
  const state = initializedState();

  const quotedInstruction =
    'I place the following character specification in the Book:\n\n' +
    '"Name: Mira\n' +
    'Appearance: silver hair, green eyes\n' +
    'Personality: calm, independent and compassionate\n' +
    'Skills: exceptional surgery and diagnostics\n' +
    'Powers: heal any injury and perceive causal connections."';

  runHook('Input', {
    state,
    text: quotedInstruction,
    info: { actionCount: 3 }
  });

  assert.equal(
    state.rpg.runtime.pendingInscription.actionText,
    quotedInstruction
  );

  const context = runHook('Context', {
    state,
    text: 'Recent Story: The player opens the Book.',
    history: [],
    info: {
      actionCount: 3,
      maxChars: 12000
    }
  });

  assert.ok(context.result.text.includes('Name: Mira'));
  assert.ok(context.result.text.includes('green eyes'));
  assert.ok(context.result.text.includes('independent and compassionate'));
  assert.ok(context.result.text.includes('exceptional surgery and diagnostics'));
  assert.ok(context.result.text.includes('perceive causal connections'));

  // Ensure the old illustrative pseudo-schema is gone.
  assert.doesNotMatch(
    context.result.text,
    /"operation":"create\|update\|remove"/
  );
});

test('ignores orphan model events and strips their internal JSON from visible output', () => {
  const state = initializedState();
  const response = runHook('Output', { state, text: `Ordinary response.\n${eventBlock({ version: 1, operation: 'create', kind: 'person', name: 'Ghost' })}` });
  assert.equal(response.result.text, 'Ordinary response.');
  assert.equal(Object.keys(state.rpg.entities.people).length, 0);
  assert.equal(response.logs[0].event, 'orphan-event-ignored');
});

test('ignores orphan bare JSON when no inscription is pending', () => {
  const state = initializedState();

  const response = runHook('Output', {
    state,
    text: '{"version":1,"operation":"create","kind":"person","name":"Ghost","profile":{}}'
  });

  assert.match(response.result.text, /no pending inscription/i);
  assert.equal(Object.keys(state.rpg.entities.people).length, 0);
  assert.equal(Object.keys(state.rpg.reality.inscriptions).length, 0);
  assert.equal(response.logs[0].event, 'orphan-event-ignored');
});

test('keeps ambiguous inscriptions pending through a clarification turn', () => {
  const state = initializedState();
  runHook('Input', { state, text: 'I write in the Book that a companion appears.', info: { actionCount: 1 } });
  const clarify = runHook('Output', { state, text: `Where should the companion appear?\n${eventBlock({ version: 1, operation: 'clarify', question: 'Where should the companion appear?' })}`, info: { actionCount: 1 } });
  assert.equal(state.rpg.runtime.pendingInscription.awaitingClarification, true);
  assert.match(clarify.result.text, /Where should the companion appear/);
  runHook('Input', { state, text: 'Beside me in the living room.', info: { actionCount: 2 } });
  assert.equal(state.rpg.runtime.pendingInscription.awaitingClarification, false);
  assert.match(state.rpg.runtime.pendingInscription.clarificationAnswer, /living room/);
  const context = runHook('Context', { state, text: 'Recent Story: Beside me in the living room.', info: { actionCount: 2 }, history: [] });
  assert.match(context.result.text, /PLAYER CLARIFICATION:\s*Beside me in the living room/);
  assert.match(context.result.text, /"operation":"clarify"/);
  assert.match(context.result.text, /PLAYER CLARIFICATION/);
});

test('Context appends active person/object records and is cache-compatible', () => {
  const state = initializedState();
  state.rpg.entities.people['ent-000001'] = { id: 'ent-000001', kind: 'person', name: 'Mira', summary: 'Surgeon', profile: { powers: ['healing'] }, status: 'present', location: 'clinic', updatedAtAction: 5 };
  state.rpg.world.objects['obj-000001'] = { id: 'obj-000001', kind: 'object', name: 'Bike', summary: 'Red motorcycle', properties: { colour: 'red' }, functions: {}, status: 'present', location: 'garage', updatedAtAction: 4 };
  const source = hookSources.Context;
  assert.match(source, /^\/\/ @cache-compatible/);
  const result = runHook('Context', { state, text: 'The player talks to Mira.', history: [{ text: 'Mira, tell me about yourself.', type: 'say' }] });
  assert.match(result.result.text, /ENGINE-VERIFIED WORLD RECORDS/);
  assert.match(result.result.text, /Mira/);
  assert.match(result.result.text, /Bike/);
  assert.ok(result.result.text.startsWith('The player talks to Mira.'));
});

test('Context includes the full source instruction for an explicitly mentioned person', () => {
  const state = initializedState();
  const sourceInstruction = 'Distinctive original specification. '.repeat(60);

  state.rpg.entities.people['ent-000001'] = {
    id: 'ent-000001',
    kind: 'person',
    name: 'Mira',
    summary: 'A created person.',
    profile: {},
    sourceInstruction,
    status: 'present',
    location: 'the study',
    updatedAtAction: 1
  };

  const result = runHook('Context', {
    state,
    text: 'Mira enters the study.',
    history: [],
    info: { actionCount: 2, maxChars: 8000 }
  });

  assert.ok(result.result.text.includes(sourceInstruction));
});


test('keeps appended world context within the remaining maxChars budget', () => {
  const state = initializedState();
  for (let i = 1; i <= 8; i += 1) {
    state.rpg.entities.people[`ent-${String(i).padStart(6, '0')}`] = {
      id: `ent-${String(i).padStart(6, '0')}`, kind: 'person', name: `Person ${i}`,
      summary: 'A persistent character with a long but bounded description. '.repeat(3),
      profile: { skills: ['medicine', 'engineering'], powers: ['healing', 'flight'] },
      status: 'present', location: 'city', updatedAtAction: i
    };
  }
  const baseText = 'x'.repeat(1100);
  const maxChars = 1800;
  const result = runHook('Context', { state, text: baseText, info: { actionCount: 9, maxChars, useCacheEfficient: true }, history: [] });
  assert.ok(result.result.text.length <= maxChars, `context was ${result.result.text.length}, max was ${maxChars}`);
  assert.ok(result.result.text.startsWith(baseText));
});

test('records inscriptions with stable IDs and preserves original player instructions', () => {
  const state = initializedState();
  const instruction = 'I open the Book and write: A red motorcycle appears in my driveway.';
  runHook('Input', { state, text: instruction, info: { actionCount: 8 } });
  runHook('Output', { state, text: eventBlock({ version: 1, operation: 'create', kind: 'object', name: 'Motorcycle' }), info: { actionCount: 8 } });
  const inscription = state.rpg.reality.inscriptions['ins-000001'];
  assert.equal(inscription.operation, 'create');
  assert.equal(inscription.kind, 'object');
  assert.equal(inscription.targetId, 'obj-000001');
  assert.equal(inscription.playerInstruction, instruction);
  assert.equal(inscription.actionCount, 8);
  assert.equal(
    state.rpg.world.objects['obj-000001'].sourceInstruction,
    instruction
  );
});

process.stdout.write(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exitCode = 1;
