// @cache-compatible
/* THE BOOK OF BECOMING — Context modifier (BOB-010) */
const modifier = (text) => {
  const rpg = state && state.rpg;
  if (!bobIsRecord(rpg)) return { text };

  const pending = bobIsRecord(rpg.runtime) && bobIsRecord(rpg.runtime.pendingInscription)
    ? rpg.runtime.pendingInscription
    : null;
  const protocol = pending ? bobBuildEventProtocol(pending) : '';
  const maxChars = info && Number.isSafeInteger(info.maxChars) ? info.maxChars : null;
  const currentLength = typeof text === 'string' ? text.length : 0;
  const protocolFits = maxChars === null || currentLength + protocol.length <= maxChars;
  const effectiveProtocol = protocolFits ? protocol : '';
  const remaining = maxChars === null
    ? 4200
    : Math.max(0, maxChars - currentLength - effectiveProtocol.length - 128);
  const worldContext = bobBuildWorldContext(state, history, text, Math.min(4200, remaining));
  const addition = worldContext + effectiveProtocol;

  // Cache-compatible Context scripts may append, but must not rewrite, remove
  // or reorder the platform-assembled context.
  return { text: addition ? `${text}${addition}` : text };
};

// Required final expression for non-Library script sections.
modifier(text)
