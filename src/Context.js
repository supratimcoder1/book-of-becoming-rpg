// @cache-compatible
/* THE BOOK OF BECOMING — Context modifier (BOB-010) */
const modifier = (text) => {
  const rpg = state && state.rpg;
  if (!bobIsRecord(rpg)) return { text };

  const pending =
    bobIsRecord(rpg.runtime) &&
    bobIsRecord(rpg.runtime.pendingInscription)
      ? rpg.runtime.pendingInscription
      : null;

  const protocol = pending
    ? bobBuildEventProtocol(pending)
    : '';

  const maxChars =
    info && Number.isSafeInteger(info.maxChars)
      ? info.maxChars
      : null;

  const currentLength =
    typeof text === 'string'
      ? text.length
      : 0;

  // Reserve space for the protocol before optional world records.
  const remainingForWorld = maxChars === null
    ? 4200
    : Math.max(
        0,
        maxChars - currentLength - protocol.length - 128
      );

  const worldContext = bobBuildWorldContext(
    state,
    history,
    text,
    Math.min(4200, remainingForWorld)
  );

  // The event handoff must come first. AI Dungeon truncates the end of
  // oversized additions, so optional world context must not precede it.
  const addition = protocol + worldContext;

  if (protocol && typeof log === 'function') {
    log({
      task: 'BOB-010',
      event: 'inscription-handoff-appended',
      failedAttempts: pending.failedAttempts || 0,
      protocolChars: protocol.length
    });

    if (
      maxChars !== null &&
      currentLength + protocol.length > maxChars
    ) {
      log({
        task: 'BOB-010',
        event: 'inscription-handoff-over-budget',
        currentChars: currentLength,
        protocolChars: protocol.length,
        maxChars
      });
    }
  }

  return {
    text: addition
      ? `${text}${addition}`
      : text
  };
};

// Required final expression for non-Library script sections.
modifier(text)