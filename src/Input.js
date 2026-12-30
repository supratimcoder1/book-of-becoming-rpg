/*
 * THE BOOK OF BECOMING — Input modifier
 *
 * BOB-006: initialize the RPG state namespace on every player action.
 * Initialization is idempotent, does not parse commands, and does not
 * change the player's submitted text.
 */
const modifier = (text) => {
  const result = bobInitializeRpgState(state);

  // Keep failures visible during development without affecting normal input.
  if (!result.ok && typeof log === 'function') {
    log({
      task: 'BOB-006',
      event: 'state-initialization-failed',
      reason: result.reason
    });
  }

  return { text };
};

// Required final expression for non-Library script sections.
modifier(text)
