/*
 * THE BOOK OF BECOMING — Input modifier
 *
 * BOB-006 / BOB-007: initialize and version-guard the RPG state namespace
 * before allowing the player's action to proceed.
 */
const modifier = (text) => {
  const result = bobInitializeRpgState(state);

  // During development, make incompatible or invalid saved state visible.
  // Do not silently rewrite it or attempt to downgrade it.
  if (!result.ok && typeof log === 'function') {
    log({
      task: 'BOB-007',
      event: 'state-initialization-failed',
      reason: result.reason,
      schemaVersion: result.schemaVersion
    });
  }

  return { text };
};

// Required final expression for non-Library script sections.
modifier(text)
