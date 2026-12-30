/* THE BOOK OF BECOMING — Output modifier (BOB-010) */
const modifier = (text) => {
  const rpg = state && state.rpg;
  if (!bobIsRecord(rpg) || !bobIsRecord(rpg.runtime)) return { text };

  const pending = bobIsRecord(rpg.runtime.pendingInscription) ? rpg.runtime.pendingInscription : null;
  const extracted = bobExtractEventBlock(text);

  if (!pending) {
    // Never apply a model-generated event without a matching player-side Book action.
    if (typeof text === 'string' && text.includes(BOB_EVENT_START)) {
      if (typeof log === 'function') log({ task: 'BOB-010', event: 'orphan-event-ignored' });
      return { text: extracted.ok ? extracted.visibleText : bobStripEventBlocks(text) };
    }
    return { text };
  }

  if (!extracted.ok) {
    bobClearPendingInscription(rpg);
    if (typeof log === 'function') log({ task: 'BOB-010', event: 'inscription-not-applied', reason: extracted.reason });
    return { text: 'The Book’s inscription could not be safely recorded. No change has been applied to reality. Please retry the inscription or clarify exactly what should happen.' };
  }

  const actionCount = info && Number.isSafeInteger(info.actionCount) ? info.actionCount : pending.actionCount;
  const result = bobApplyBookEvent(state, pending, extracted.event, actionCount);

  if (!result.ok) {
    bobClearPendingInscription(state.rpg);
    if (typeof log === 'function') log({ task: 'BOB-010', event: 'inscription-rejected', reason: result.reason });
    return { text: 'The Book’s inscription could not be safely applied. No change has been made, and the existing world remains intact. Please clarify the target or rewrite the instruction.' };
  }

  if (result.clarification) {
    pending.awaitingClarification = true;
    pending.clarificationAnswer = '';
    state.rpg.runtime.pendingInscription = pending;
    return { text: extracted.visibleText || result.question };
  }

  try {
    bobSyncStoryCard(result.target, storyCards);
  } catch (error) {
    if (typeof log === 'function') log({ task: 'BOB-010', event: 'story-card-sync-failed', reason: error && error.message ? error.message : 'unknown' });
  }

  bobClearPendingInscription(state.rpg);
  const visible = extracted.visibleText || bobFormatEventFallback(result);
  if (typeof log === 'function') log({ task: 'BOB-010', event: 'inscription-applied', operation: result.operation, kind: result.kind, id: result.target.id });
  return { text: visible };
};

// Required final expression for non-Library script sections.
modifier(text)
