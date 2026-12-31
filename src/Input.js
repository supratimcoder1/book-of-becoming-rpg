/* THE BOOK OF BECOMING — Input modifier (BOB-010) */
const modifier = (text) => {
  const init = bobInitializeRpgState(state);

  if (!init.ok) {
    if (typeof log === 'function') {
      log({
        task: 'BOB-010',
        event: 'state-initialization-failed',
        reason: init.reason
      });
    }

    return { text };
  }

  const rpg = state.rpg;

  const previous = bobIsRecord(rpg.runtime.pendingInscription)
    ? rpg.runtime.pendingInscription
    : null;

  const actionCount =
    info && Number.isSafeInteger(info.actionCount)
      ? info.actionCount
      : null;

  if (bobDetectBookInstruction(text)) {
    rpg.runtime.pendingInscription = {
      actionText: String(text).slice(0, 4250),
      actionCount,
      awaitingClarification: false,
      clarificationAnswer: '',
      failedAttempts: 0,
      lastFailureReason: ''
    };
  } else if (
    previous &&
    previous.awaitingClarification &&
    !/\b(?:cancel|never mind|nevermind|forget it|stop the inscription)\b/i.test(String(text))
  ) {
    previous.clarificationAnswer = String(text).slice(0, 2000);
    previous.actionCount = actionCount;
    previous.awaitingClarification = false;
    previous.failedAttempts = 0;
    previous.lastFailureReason = '';

    rpg.runtime.pendingInscription = previous;
  } else {
    // A new player action replaces or abandons an unsuccessful inscription.
    // This branch does not run when the player presses Retry.
    bobClearPendingInscription(rpg);
  }

  return { text };
};

// Required final expression for non-Library script sections.
modifier(text)