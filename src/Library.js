/*
 * THE BOOK OF BECOMING — Shared Library
 * BOB-006/007/008/009: persistent state, schema compatibility, validation, IDs.
 * BOB-010: first playable manifestation pipeline for people, objects and
 *          generic reality changes, with a machine-verified event protocol.
 *
 * The RPG owns only state.rpg. Platform-owned state fields remain untouched.
 */

const BOB_RPG_SCHEMA_VERSION = 2;
const BOB_EVENT_START = '[[BOB_EVENT_V1]]';
const BOB_EVENT_END = '[[/BOB_EVENT_V1]]';
const BOB_MAX_EVENT_LENGTH = 28000;
const BOB_MAX_JSON_DEPTH = 12;
const BOB_MAX_JSON_NODES = 4000;

function bobIsRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function bobHasOwn(record, key) {
  return bobIsRecord(record) && typeof key === 'string' &&
    Object.prototype.hasOwnProperty.call(record, key);
}

function bobIsNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function bobIsFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function bobIsSafeIntegerInRange(value, min, max) {
  return Number.isSafeInteger(value) && Number.isSafeInteger(min) &&
    Number.isSafeInteger(max) && min <= max && value >= min && value <= max;
}

function bobReadOwnString(record, key, maxLength) {
  if (!bobHasOwn(record, key)) return null;
  if (maxLength !== undefined && (!Number.isSafeInteger(maxLength) || maxLength < 1)) return null;
  const value = record[key];
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  if (!normalized || (maxLength !== undefined && normalized.length > maxLength)) return null;
  return normalized;
}

function bobReadOwnInteger(record, key, min, max) {
  if (!bobHasOwn(record, key) || !bobIsSafeIntegerInRange(record[key], min, max)) return null;
  return record[key];
}

function bobAllocateId(counterRecord, counterKey, prefix) {
  if (!bobIsRecord(counterRecord)) return { ok: false, id: null, value: null, reason: 'invalid-counter-record' };
  if (typeof counterKey !== 'string' || !/^[a-z][a-zA-Z0-9_]{0,31}$/.test(counterKey)) {
    return { ok: false, id: null, value: null, reason: 'invalid-counter-key' };
  }
  if (typeof prefix !== 'string' || !/^[a-z][a-z0-9-]{0,15}$/.test(prefix)) {
    return { ok: false, id: null, value: null, reason: 'invalid-id-prefix' };
  }
  const current = bobHasOwn(counterRecord, counterKey) ? counterRecord[counterKey] : 0;
  if (!Number.isSafeInteger(current) || current < 0) {
    return { ok: false, id: null, value: null, reason: 'invalid-counter-value' };
  }
  if (current >= Number.MAX_SAFE_INTEGER) {
    return { ok: false, id: null, value: null, reason: 'counter-exhausted' };
  }
  const next = current + 1;
  counterRecord[counterKey] = next;
  return { ok: true, id: `${prefix}-${String(next).padStart(6, '0')}`, value: next, reason: null };
}

function bobCreateInitialRpgState() {
  return {
    schemaVersion: BOB_RPG_SCHEMA_VERSION,
    player: {},
    world: { objects: {}, counters: {} },
    entities: { people: {}, counters: {} },
    inventory: {},
    quests: {},
    reality: { records: {}, inscriptions: {}, counters: {} },
    runtime: {}
  };
}

/** Adds the V0.2 domain sub-records while preserving all existing sibling data. */
function bobEnsureManifestationContainers(rpg) {
  let changed = false;
  const requirements = [
    [rpg.entities, 'people'], [rpg.entities, 'counters'],
    [rpg.world, 'objects'], [rpg.world, 'counters'],
    [rpg.reality, 'records'], [rpg.reality, 'inscriptions'], [rpg.reality, 'counters']
  ];
  for (let i = 0; i < requirements.length; i += 1) {
    const owner = requirements[i][0];
    const key = requirements[i][1];
    if (!bobIsRecord(owner[key])) {
      owner[key] = {};
      changed = true;
    }
  }
  if (!bobIsRecord(rpg.runtime)) {
    rpg.runtime = {};
    changed = true;
  }
  return changed;
}

/** Initialize/migrate RPG-owned state. V0/unversioned and V1 migrate to V2. */
function bobInitializeRpgState(state) {
  if (!bobIsRecord(state)) {
    return { ok: false, changed: false, created: false, migrated: false, schemaVersion: null, reason: 'invalid-platform-state' };
  }
  if (!bobIsRecord(state.rpg)) {
    state.rpg = bobCreateInitialRpgState();
    return { ok: true, changed: true, created: true, migrated: false, schemaVersion: BOB_RPG_SCHEMA_VERSION, reason: null };
  }

  const rpg = state.rpg;
  const hasVersion = bobHasOwn(rpg, 'schemaVersion');
  const version = rpg.schemaVersion;
  let migrated = false;
  if (hasVersion && version === BOB_RPG_SCHEMA_VERSION) {
    migrated = false;
  } else if (!hasVersion || version === 0 || version === 1) {
    migrated = true; // Unversioned BOB-006/v0 and BOB-007/v1 saves migrate to v2.
  } else if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 0) {
    return { ok: false, changed: false, created: false, migrated: false, schemaVersion: version, reason: 'invalid-schema-version' };
  } else if (version > BOB_RPG_SCHEMA_VERSION) {
    return { ok: false, changed: false, created: false, migrated: false, schemaVersion: version, reason: 'unsupported-future-schema' };
  } else {
    return { ok: false, changed: false, created: false, migrated: false, schemaVersion: version, reason: 'unsupported-legacy-schema' };
  }

  let changed = false;
  const roots = ['player', 'world', 'entities', 'inventory', 'quests', 'reality'];
  for (let i = 0; i < roots.length; i += 1) {
    if (!bobIsRecord(rpg[roots[i]])) {
      rpg[roots[i]] = {};
      changed = true;
    }
  }
  if (bobEnsureManifestationContainers(rpg)) changed = true;
  if (migrated || rpg.schemaVersion !== BOB_RPG_SCHEMA_VERSION) {
    rpg.schemaVersion = BOB_RPG_SCHEMA_VERSION;
    changed = true;
  }
  return { ok: true, changed, created: false, migrated, schemaVersion: BOB_RPG_SCHEMA_VERSION, reason: null };
}

/**
 * Detect an intentional written/told instruction addressed to the Book.
 * This is only a routing hint; the model still interprets the actual intent.
 */
function bobDetectBookInstruction(text) {
  if (typeof text !== 'string') return false;

  const hasBook =
    /\b(?:the\s+)?book(?:\s+of\s+becoming)?\b|\bits\s+pages\b/i.test(text);

  const hasInstruction =
    /\b(?:write|writes|wrote|writing|write\s+down|inscribe|inscribes|inscribed|inscribing|inscription|inscriptions|record|records|recorded|enter|enters|entered|tell|tells|told|command|commands|commanded|use|uses|used|create|creates|created|make|makes|made|manifest|manifests|manifested|summon|summons|summoned|alter|alters|altered|change|changes|changed|remove|removes|removed|transform|transforms|transformed|put|puts|place|places|placed|insert|inserts|inserted|etch|etches|etched|engrave|engraves|engraved)\b/i.test(text);

  return hasBook && hasInstruction;
}

/** Validate/copy arbitrary JSON profile data without allowing prototype keys. */
function bobCopyJsonValue(value, depth, counter) {
  const currentDepth = depth || 0;
  const stats = counter || { nodes: 0 };
  stats.nodes += 1;
  if (stats.nodes > BOB_MAX_JSON_NODES || currentDepth > BOB_MAX_JSON_DEPTH) {
    throw new Error('profile-too-complex');
  }
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (Array.isArray(value)) {
    const out = [];
    for (let i = 0; i < value.length; i += 1) out.push(bobCopyJsonValue(value[i], currentDepth + 1, stats));
    return out;
  }
  if (!bobIsRecord(value)) throw new Error('invalid-profile-value');
  const out = {};
  const keys = Object.keys(value);
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    if (key === '__proto__' || key === 'prototype' || key === 'constructor') throw new Error('unsafe-profile-key');
    out[key] = bobCopyJsonValue(value[key], currentDepth + 1, stats);
  }
  return out;
}

function bobMergeJsonRecords(target, patch) {
  if (!bobIsRecord(target) || !bobIsRecord(patch)) throw new Error('invalid-patch');
  const result = bobCopyJsonValue(target, 0, { nodes: 0 });
  const patchCopy = bobCopyJsonValue(patch, 0, { nodes: 0 });
  const keys = Object.keys(patchCopy);
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    if (bobIsRecord(result[key]) && bobIsRecord(patchCopy[key])) {
      result[key] = bobMergeJsonRecords(result[key], patchCopy[key]);
    } else {
      result[key] = patchCopy[key];
    }
  }
  return result;
}

function bobGetRecordTable(rpg, kind) {
  if (kind === 'person') return rpg.entities.people;
  if (kind === 'object') return rpg.world.objects;
  if (kind === 'reality_change') return rpg.reality.records;
  return null;
}

function bobGetCounterTable(rpg, kind) {
  if (kind === 'person') return { record: rpg.entities.counters, key: 'person', prefix: 'ent' };
  if (kind === 'object') return { record: rpg.world.counters, key: 'object', prefix: 'obj' };
  if (kind === 'reality_change') return { record: rpg.reality.counters, key: 'change', prefix: 'rea' };
  return null;
}

function bobFindTarget(table, event) {
  const targetId = bobReadOwnString(event, 'targetId', 100);
  if (targetId) return bobHasOwn(table, targetId) ? { id: targetId, record: table[targetId] } : null;
  const targetName = bobReadOwnString(event, 'targetName', 100);
  if (!targetName) return null;
  const wanted = targetName.toLocaleLowerCase();
  const matches = [];
  const ids = Object.keys(table);
  for (let i = 0; i < ids.length; i += 1) {
    const candidate = table[ids[i]];
    if (bobIsRecord(candidate) && candidate.status === 'present' &&
        typeof candidate.name === 'string' && candidate.name.toLocaleLowerCase() === wanted) {
      matches.push({ id: ids[i], record: candidate });
    }
  }
  return matches.length === 1 ? matches[0] : null;
}

function bobCreateEntityRecord(rpg, event, actionCount, pending) {
  const kind = event.kind;
  const table = bobGetRecordTable(rpg, kind);
  const counter = bobGetCounterTable(rpg, kind);

  if (!table || !counter) {
    throw new Error('unsupported-entity-kind');
  }

  const name = bobReadOwnString(event, 'name', 100);
  if (!name) {
    throw new Error('invalid-entity-name');
  }

  const summary =
    bobReadOwnString(event, 'summary', 1200) ||
    `${name} is now present in the world.`;

  const sourceInstruction =
    bobIsRecord(pending) &&
    typeof pending.actionText === 'string'
      ? pending.actionText.slice(0, 4250)
      : '';

  const idResult = bobAllocateId(
    counter.record,
    counter.key,
    counter.prefix
  );

  if (!idResult.ok) {
    throw new Error(idResult.reason);
  }

  const record = {
    id: idResult.id,
    kind,
    name,
    summary,
    status: 'present',
    location:
      bobReadOwnString(event, 'location', 500) ||
      'current location',
    createdAtAction: Number.isSafeInteger(actionCount)
      ? actionCount
      : null,
    updatedAtAction: Number.isSafeInteger(actionCount)
      ? actionCount
      : null,
    sourceInstruction
  };

  if (kind === 'person') {
    record.profile = bobIsRecord(event.profile)
      ? bobCopyJsonValue(event.profile, 0, { nodes: 0 })
      : {};
  } else if (kind === 'object') {
    record.properties =
      bobIsRecord(event.properties) || Array.isArray(event.properties)
        ? bobCopyJsonValue(event.properties, 0, { nodes: 0 })
        : {};
    record.functions =
      bobIsRecord(event.functions) || Array.isArray(event.functions)
        ? bobCopyJsonValue(event.functions, 0, { nodes: 0 })
        : {};
    record.condition =
      bobReadOwnString(event, 'condition', 500) ||
      'as described in its inscription';
  } else {
    record.details = bobIsRecord(event.details)
      ? bobCopyJsonValue(event.details, 0, { nodes: 0 })
      : {};
  }

  table[idResult.id] = record;
  return record;
}

function bobUpdateEntityRecord(rpg, event, actionCount) {
  const table = bobGetRecordTable(rpg, event.kind);
  if (!table) throw new Error('unsupported-entity-kind');
  const found = bobFindTarget(table, event);
  if (!found || !bobIsRecord(found.record) || found.record.status !== 'present') throw new Error('target-not-found-or-ambiguous');
  if (!bobIsRecord(event.patch)) throw new Error('invalid-update-patch');
  const patch = bobCopyJsonValue(event.patch, 0, { nodes: 0 });
  const record = found.record;
  if (event.kind === 'person') {
    const allowed = {};
    if (bobIsRecord(patch.profile)) allowed.profile = bobMergeJsonRecords(bobIsRecord(record.profile) ? record.profile : {}, patch.profile);
    if (typeof patch.summary === 'string' && patch.summary.trim()) allowed.summary = patch.summary.trim().slice(0, 1200);
    if (typeof patch.location === 'string' && patch.location.trim()) allowed.location = patch.location.trim().slice(0, 500);
    if (typeof patch.name === 'string' && patch.name.trim()) allowed.name = patch.name.trim().slice(0, 100);
    if (!Object.keys(allowed).length) throw new Error('empty-update-patch');
    const merged = bobMergeJsonRecords(record, allowed);
    Object.assign(record, merged);
  } else if (event.kind === 'object') {
    const allowed = {};
    if (patch.properties && (bobIsRecord(patch.properties) || Array.isArray(patch.properties))) {
      const oldValue = record.properties || {};
      allowed.properties = bobIsRecord(oldValue) && bobIsRecord(patch.properties)
        ? bobMergeJsonRecords(oldValue, patch.properties) : bobCopyJsonValue(patch.properties, 0, { nodes: 0 });
    }
    if (patch.functions && (bobIsRecord(patch.functions) || Array.isArray(patch.functions))) {
      const oldValue = record.functions || {};
      allowed.functions = bobIsRecord(oldValue) && bobIsRecord(patch.functions)
        ? bobMergeJsonRecords(oldValue, patch.functions) : bobCopyJsonValue(patch.functions, 0, { nodes: 0 });
    }
    if (typeof patch.condition === 'string') allowed.condition = patch.condition.trim().slice(0, 500);
    if (typeof patch.location === 'string' && patch.location.trim()) allowed.location = patch.location.trim().slice(0, 500);
    if (typeof patch.summary === 'string' && patch.summary.trim()) allowed.summary = patch.summary.trim().slice(0, 1200);
    if (typeof patch.name === 'string' && patch.name.trim()) allowed.name = patch.name.trim().slice(0, 100);
    if (!Object.keys(allowed).length) throw new Error('empty-update-patch');
    Object.assign(record, allowed);
  } else {
    const allowed = {};
    if (bobIsRecord(patch.details)) allowed.details = bobMergeJsonRecords(record.details || {}, patch.details);
    if (typeof patch.summary === 'string' && patch.summary.trim()) allowed.summary = patch.summary.trim().slice(0, 1200);
    if (typeof patch.name === 'string' && patch.name.trim()) allowed.name = patch.name.trim().slice(0, 100);
    if (!Object.keys(allowed).length) throw new Error('empty-update-patch');
    Object.assign(record, allowed);
  }
  record.updatedAtAction = Number.isSafeInteger(actionCount) ? actionCount : null;
  return record;
}

function bobRemoveEntityRecord(rpg, event, actionCount) {
  const table = bobGetRecordTable(rpg, event.kind);
  if (!table) throw new Error('unsupported-entity-kind');
  const found = bobFindTarget(table, event);
  if (!found || !bobIsRecord(found.record) || found.record.status !== 'present') throw new Error('target-not-found-or-ambiguous');
  found.record.status = 'removed';
  found.record.removedAtAction = Number.isSafeInteger(actionCount) ? actionCount : null;
  found.record.updatedAtAction = Number.isSafeInteger(actionCount) ? actionCount : null;
  return found.record;
}

function bobRecordInscription(rpg, pending, event, targetRecord, actionCount) {
  const allocated = bobAllocateId(rpg.reality.counters, 'inscription', 'ins');
  if (!allocated.ok) throw new Error(allocated.reason);
  const record = {
    id: allocated.id,
    operation: event.operation,
    kind: event.kind,
    targetId: targetRecord ? targetRecord.id : null,
    targetName: targetRecord ? targetRecord.name : null,
    playerInstruction: String(pending.actionText || '').slice(0, 4250),
    actionCount: Number.isSafeInteger(actionCount) ? actionCount : null
  };
  rpg.reality.inscriptions[allocated.id] = record;
  return record;
}

/** Apply exactly one parsed event atomically. Any error restores state.rpg. */
function bobApplyBookEvent(state, pending, event, actionCount) {
  if (!bobIsRecord(state) || !bobIsRecord(state.rpg)) return { ok: false, reason: 'missing-rpg-state' };
  const rpg = state.rpg;
  const snapshot = JSON.stringify(rpg);
  try {
    if (!bobIsRecord(event) || event.version !== 1) throw new Error('unsupported-event-version');
    if (event.operation === 'clarify') {
      const question = bobReadOwnString(event, 'question', 1000);
      if (!question) throw new Error('invalid-clarification');
      return { ok: true, clarification: true, question };
    }
    if (!['person', 'object', 'reality_change'].includes(event.kind)) throw new Error('unsupported-entity-kind');
    let target;
    if (event.operation === 'create') {
      target = bobCreateEntityRecord(rpg, event, actionCount, pending);
    } else if (event.operation === 'update') {
      target = bobUpdateEntityRecord(rpg, event, actionCount);
    } else if (event.operation === 'remove') {
      target = bobRemoveEntityRecord(rpg, event, actionCount);
    } else {
      throw new Error('unsupported-event-operation');
    }
    const inscription = bobRecordInscription(rpg, pending, event, target, actionCount);
    return { ok: true, clarification: false, operation: event.operation, kind: event.kind, target, inscription };
  } catch (error) {
    state.rpg = JSON.parse(snapshot);
    return { ok: false, reason: error && error.message ? error.message : 'event-application-failed' };
  }
}

function bobRenderRecordForStoryCard(record) {
  const status = record.status === 'present'
    ? 'PRESENT'
    : 'REMOVED';

  let details = '';

  if (record.kind === 'person') {
    details = JSON.stringify(record.profile || {});
  } else if (record.kind === 'object') {
    details = JSON.stringify({
      properties: record.properties || {},
      functions: record.functions || {},
      condition: record.condition || ''
    });
  } else {
    details = JSON.stringify(record.details || {});
  }

  const sections = [
    `${record.name} [${record.id}] — ${status}.`,
    `Location: ${record.location || 'unspecified'}.`,
    record.summary || '',
    record.sourceInstruction
      ? `Original player specification: ${record.sourceInstruction}`
      : '',
    details !== '{}'
      ? `Additional structured details: ${details}`
      : ''
  ].filter(Boolean);

  return sections.join('\n').slice(0, 1900);
}

function bobSyncStoryCard(record, storyCards) {
  if (!Array.isArray(storyCards)) return;
  const title = record.storyCardTitle || `${record.name} [${record.id}]`;
  const existingIndex = storyCards.findIndex(card => card && card.title === title);
  if (record.status !== 'present') {
    if (existingIndex >= 0 && typeof removeStoryCard === 'function') removeStoryCard(existingIndex);
    return;
  }
  const keys = String(record.name || '').slice(0, 100);
  const entry = bobRenderRecordForStoryCard(record);
  const type = record.kind === 'person' ? 'character' : (record.kind === 'object' ? 'object' : 'world_lore');
  if (existingIndex >= 0 && typeof updateStoryCard === 'function') {
    updateStoryCard(existingIndex, keys, entry, type, title, 'Managed by The Book of Becoming');
  } else if (existingIndex < 0 && typeof addStoryCard === 'function') {
    addStoryCard(keys, entry, type, title, 'Managed by The Book of Becoming');
  }
  record.storyCardTitle = title;
}

function bobExtractEventBlock(text) {
  if (typeof text !== 'string') {
    return { ok: false, reason: 'invalid-output-text' };
  }

  const startCount = text.split(BOB_EVENT_START).length - 1;
  const endCount = text.split(BOB_EVENT_END).length - 1;

  // Legacy delimiter-based format remains supported.
  if (startCount > 0 || endCount > 0) {
    if (startCount !== 1 || endCount !== 1) {
      return {
        ok: false,
        reason: 'multiple-or-unbalanced-event-blocks'
      };
    }

    const start = text.indexOf(BOB_EVENT_START);
    const end = text.indexOf(BOB_EVENT_END);

    if (end < start) {
      return { ok: false, reason: 'unbalanced-event-block' };
    }

    const raw = text.slice(
      start + BOB_EVENT_START.length,
      end
    ).trim();

    if (!raw || raw.length > BOB_MAX_EVENT_LENGTH) {
      return { ok: false, reason: 'invalid-event-length' };
    }

    try {
      const event = JSON.parse(raw);

      if (!bobIsRecord(event)) {
        return {
          ok: false,
          reason: 'event-must-be-object'
        };
      }

      const visibleText = (
        text.slice(0, start) +
        text.slice(end + BOB_EVENT_END.length)
      ).trim();

      return {
        ok: true,
        event,
        visibleText,
        format: 'delimited'
      };
    } catch (error) {
      return {
        ok: false,
        reason: 'invalid-event-json',
        parseError: String(
          error && error.message
            ? error.message
            : error
        ).slice(0, 200),
        rawLength: raw.length,
        rawPreview: raw.slice(0, 1200),
        rawEscaped: JSON.stringify(raw.slice(0, 1200))
      };
    }
  }

  // Current compact JSON-only format.
  let raw = text.trim();

  // Tolerate the exact empty-array preamble observed in live output,
  // but only when it is immediately followed by a JSON object.
  if (/^\[\s*\]\s*(?=\{)/.test(raw)) {
    raw = raw.replace(/^\[\s*\]\s*/, '');
  }

  if (!raw.startsWith('{')) {
    return {
      ok: false,
      missing: true,
      reason: 'missing-event-block'
    };
  }

  if (raw.length > BOB_MAX_EVENT_LENGTH) {
    return { ok: false, reason: 'invalid-event-length' };
  }

  try {
    const event = JSON.parse(raw);

    if (!bobIsRecord(event)) {
      return { ok: false, reason: 'event-must-be-object' };
    }

    return {
      ok: true,
      event,
      visibleText: '',
      format: 'bare-json'
    };
  } catch (error) {
    return {
      ok: false,
      reason: 'invalid-event-json',
      parseError: String(
        error && error.message
          ? error.message
          : error
      ).slice(0, 200),
      rawLength: raw.length,
      rawPreview: raw.slice(0, 1200),
      rawEscaped: JSON.stringify(raw.slice(0, 1200))
    };
  }
}

function bobBuildWorldContext(state, history, currentText, maxAdditionChars) {
  const rpg = state && state.rpg;
  if (!bobIsRecord(rpg)) return '';
  const candidates = [];
  const pools = [
    bobIsRecord(rpg.entities) && bobIsRecord(rpg.entities.people) ? Object.values(rpg.entities.people) : [],
    bobIsRecord(rpg.world) && bobIsRecord(rpg.world.objects) ? Object.values(rpg.world.objects) : [],
    bobIsRecord(rpg.reality) && bobIsRecord(rpg.reality.records) ? Object.values(rpg.reality.records) : []
  ];
  const signals = [typeof currentText === 'string' ? currentText : ''];
  if (Array.isArray(history)) {
    for (let i = Math.max(0, history.length - 5); i < history.length; i += 1) {
      if (history[i] && typeof history[i].text === 'string') signals.push(history[i].text);
    }
  }
  const signal = signals.join(' ').toLocaleLowerCase();
  for (let p = 0; p < pools.length; p += 1) {
    const startAt = Math.max(0, pools[p].length - 300);
    for (let i = startAt; i < pools[p].length; i += 1) {
      const record = pools[p][i];
      if (!bobIsRecord(record) || record.status !== 'present' || !bobIsNonEmptyString(record.name)) continue;
      const name = record.name.toLocaleLowerCase();
      const exactMention = signal.includes(name);
      candidates.push({ record, exactMention, updatedAtAction: Number.isSafeInteger(record.updatedAtAction) ? record.updatedAtAction : 0 });
    }
  }
  candidates.sort((a, b) => Number(b.exactMention) - Number(a.exactMention) || b.updatedAtAction - a.updatedAtAction);
  if (!candidates.length) return '';

  const header = '\n\n[ENGINE-VERIFIED WORLD RECORDS — AUTHORITATIVE]\n';
  const footer = '\nTreat status, identity and recorded properties above as canon. Do not silently rename, duplicate, remove or contradict them. Persons are autonomous individuals and speak/act according to their profile; objects are non-living and do not converse or make decisions.\n';
  const budget = Number.isSafeInteger(maxAdditionChars) && maxAdditionChars > 0
    ? maxAdditionChars
    : 4200;
  if (budget < header.length + footer.length + 80) return '';

  const lines = [];
  let used = header.length + footer.length;
  for (let i = 0; i < candidates.length && lines.length < 10; i += 1) {
    const record = candidates[i].record;
    let detail;
    if (record.kind === 'person') {
      detail = JSON.stringify({
        profile: record.profile || {},
        originalInstruction: record.sourceInstruction || ''
      });
    } else if (record.kind === 'object') {
      detail = JSON.stringify({
        properties: record.properties || {},
        functions: record.functions || {},
        condition: record.condition || '',
        originalInstruction: record.sourceInstruction || ''
      });
    } else {
      detail = JSON.stringify({
        details: record.details || {},
        originalInstruction: record.sourceInstruction || ''
      });
    }
    const prefix = `${record.kind.toUpperCase()} ${record.id} | ${record.name} | ${record.summary || ''} | location=${record.location || 'unspecified'} | details=`;
    const availableForLine = budget - used - (lines.length ? 1 : 0);
    if (availableForLine < prefix.length + 32) break;
    const detailLimit = Math.min(
      candidates[i].exactMention ? 3600 : 900,
      availableForLine - prefix.length - 1
    );
    if (detail.length > detailLimit) detail = detail.slice(0, Math.max(0, detailLimit - 1)) + '…';
    const line = prefix + detail;
    if (used + line.length + (lines.length ? 1 : 0) > budget) break;
    lines.push(line);
    used += line.length + (lines.length > 0 ? 1 : 0);
  }
  return lines.length ? header + lines.join('\n') + footer : '';
}

function bobBuildEventProtocol(pending) {
  if (!bobIsRecord(pending)) return '';

  const original = String(pending.actionText || '').slice(0, 4250);
  const clarification = String(pending.clarificationAnswer || '').slice(0, 2000);

  const failedAttempts =
    Number.isSafeInteger(pending.failedAttempts) &&
    pending.failedAttempts > 0
      ? pending.failedAttempts
      : 0;

  const retryNote = failedAttempts > 0
    ? `
RETRY:
The previous generation did not produce a valid event.
No change has been applied.
Return the compact event again for the same original inscription.
`
    : '';

  return `

[THE BOOK OF BECOMING — EVENT HANDOFF]

You are identifying the requested reality change for the Book of Becoming.
The script independently preserves the player's complete original instruction.

YOUR TASK:
Identify only:
- The operation.
- The entity kind.
- The entity name.

Do not serialize the character's complete profile or the object's
complete properties. Do not copy the player's entire description
into the JSON. The original instruction is already preserved by the script.

PERSON CREATION:
Return exactly this structure, replacing the name:
{"version":1,"operation":"create","kind":"person","name":"Mira"}

OBJECT CREATION:
Return exactly this structure, replacing the name:
{"version":1,"operation":"create","kind":"object","name":"Ducati sport motorcycle"}

GENERAL REALITY CHANGE:
Return:
{"version":1,"operation":"create","kind":"reality_change","name":"Local gravity alteration"}

UPDATES:
Use the existing ID from Engine-Verified World Records.
Return a valid update patch.
Example:
{"version":1,"operation":"update","kind":"person","targetId":"ent-000001","patch":{"profile":{"powers":["healing any injury"]}}}

REMOVALS:
Use the existing ID.
Example:
{"version":1,"operation":"remove","kind":"person","targetId":"ent-000001"}

CLARIFICATION:
If materially ambiguous, return:
{"version":1,"operation":"clarify","question":"Where should the person appear?"}

IMPORTANT:
- Never invent target IDs.
- Never invent a different name.
- Do not omit the entity kind.
- Do not add empty profile, skills, powers, properties or functions.
- Do not output an empty array.
- Do not output Markdown or code fences.
- Do not output narrative prose.
- Do not output delimiter markers.
- Return one complete JSON object, nothing else.

The entire original instruction is authoritative, including quoted,
multiline and formatted specifications. Read it to identify the intended
creation. Do not discard quoted text.

${retryNote}

[ORIGINAL PLAYER INSTRUCTION]
${original}
[END ORIGINAL PLAYER INSTRUCTION]

${clarification ? `PLAYER CLARIFICATION:\n${clarification}\n` : ''}

Return exactly one compact, valid JSON object.
`;
}

function bobClearPendingInscription(rpg) {
  if (bobIsRecord(rpg) && bobIsRecord(rpg.runtime)) delete rpg.runtime.pendingInscription;
}

function bobFormatEventFallback(result) {
  if (!result || !result.target) return 'The Book’s pages settle. The inscription has been recorded, but its manifestation details are not available.';
  const target = result.target;
  if (result.operation === 'remove') return `The Book’s inscription takes effect. ${target.name} is no longer present.`;
  if (result.operation === 'update') return `The Book’s inscription takes effect. ${target.name} has changed as written.`;
  const place = target.location === 'current location' ? 'nearby' : `at ${target.location}`;
  if (target.kind === 'person') return `The pages shimmer, and ${target.name} appears ${place}.`;
  if (target.kind === 'object') return `The pages shimmer, and ${target.name} materialises ${place}.`;
  return `The Book’s inscription takes effect: ${target.summary || target.name}.`;
}
