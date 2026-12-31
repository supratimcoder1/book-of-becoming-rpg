/* THE BOOK OF BECOMING — Output modifier (BOB-010) */
const modifier = (text) => {
  const rpg = state && state.rpg;
  if (!bobIsRecord(rpg) || !bobIsRecord(rpg.runtime)) {
    return { text };
  }

  const pending = bobIsRecord(rpg.runtime.pendingInscription)
    ? rpg.runtime.pendingInscription
    : null;

  const extracted = bobExtractEventBlock(text);

  // Temporary diagnostic: expose exactly why the JSON candidate failed.
  if (
    pending &&
    !extracted.ok &&
    typeof log === 'function'
  ) {
    log({
      task: 'BOB-010',
      event: 'inscription-parse-diagnostic',
      reason: extracted.reason,
      parseError: extracted.parseError || null,
      rawLength: extracted.rawLength ||
        (typeof text === 'string' ? text.length : 0),
      rawPreview: extracted.rawPreview ||
        (typeof text === 'string' ? text.slice(0, 1200) : ''),
      rawEscaped: extracted.rawEscaped ||
        JSON.stringify(typeof text === 'string' ? text.slice(0, 1200) : '')
    });
  }

  // Never apply an AI-generated event without a matching player-side
  // Book instruction. Retry after a successful inscription may reach here.
  if (!pending) {
    if (
      extracted.ok &&
      extracted.format === 'bare-json'
    ) {
      if (typeof log === 'function') {
        log({
          task: 'BOB-010',
          event: 'orphan-event-ignored',
          format: 'bare-json'
        });
      }

      return {
        text: 'The Book has no pending inscription. No change has been applied.'
      };
    }

    if (
      typeof text === 'string' &&
      text.includes(BOB_EVENT_START)
    ) {
      if (typeof log === 'function') {
        log({
          task: 'BOB-010',
          event: 'orphan-event-ignored'
        });
      }

      return {
        text: extracted.ok
          ? extracted.visibleText
          : bobStripEventBlocks(text)
      };
    }

    return { text };
  }

  // A failed generation must NOT destroy the player's pending instruction.
  // Input does not run on Retry; Context needs this state to rebuild the
  // structured handoff for the next generation.
  const retainPendingForRetry = (reason) => {
    // Reacquire state.rpg because bobApplyBookEvent() may replace it with a
    // restored snapshot after rejection.
    const currentRpg = state && state.rpg;

    if (
      !bobIsRecord(currentRpg) ||
      !bobIsRecord(currentRpg.runtime)
    ) {
      return;
    }

    const currentPending =
      bobIsRecord(currentRpg.runtime.pendingInscription)
        ? currentRpg.runtime.pendingInscription
        : null;

    if (!currentPending) {
      return;
    }

    const previousFailures =
      Number.isSafeInteger(currentPending.failedAttempts) &&
      currentPending.failedAttempts >= 0
        ? currentPending.failedAttempts
        : 0;

    currentPending.failedAttempts = previousFailures + 1;

    currentPending.lastFailureReason =
      typeof reason === 'string'
        ? reason.slice(0, 120)
        : 'event-application-failed';

    currentRpg.runtime.pendingInscription = currentPending;

    if (typeof log === 'function') {
      log({
        task: 'BOB-010',
        event: 'inscription-retry-preserved',
        reason: currentPending.lastFailureReason,
        failedAttempts: currentPending.failedAttempts
      });
    }
  };

  if (!extracted.ok) {
    retainPendingForRetry(extracted.reason);

    return {
      text: 'The Book’s inscription could not be safely applied. No change has been made, and the existing world remains intact. Your original inscription is still pending. Retry the generation or submit a new player action to replace it.'
    };
  }

  // Retry may temporarily change info.actionCount. The original player
  // action's count, captured by Input, is the stable value for this event.
  const actionCount = Number.isSafeInteger(pending.actionCount)
    ? pending.actionCount
    : (
        info && Number.isSafeInteger(info.actionCount)
          ? info.actionCount
          : null
      );

  const result = bobApplyBookEvent(
    state,
    pending,
    extracted.event,
    actionCount
  );

  if (!result.ok) {
    retainPendingForRetry(result.reason);

    return {
      text: 'The Book’s inscription could not be safely applied. No change has been made, and the existing world remains intact. Your original inscription is still pending. Retry the generation or submit a new player action to replace it.'
    };
  }

  if (result.clarification) {
    pending.awaitingClarification = true;
    pending.clarificationAnswer = '';
    pending.failedAttempts = 0;
    pending.lastFailureReason = '';

    state.rpg.runtime.pendingInscription = pending;

    return {
      text: extracted.visibleText || result.question
    };
  }

  try {
    bobSyncStoryCard(result.target, storyCards);
  } catch (error) {
    if (typeof log === 'function') {
      log({
        task: 'BOB-010',
        event: 'story-card-sync-failed',
        reason: error && error.message
          ? error.message
          : 'unknown'
      });
    }
  }

  // Clear only after the RPG event has been successfully applied.
  bobClearPendingInscription(state.rpg);

  const visible =
    extracted.visibleText || bobFormatEventFallback(result);

  if (typeof log === 'function') {
    log({
      task: 'BOB-010',
      event: 'inscription-applied',
      operation: result.operation,
      kind: result.kind,
      id: result.target.id
    });
  }

  return { text: visible };
};

// Required final expression for non-Library script sections.
modifier(text)