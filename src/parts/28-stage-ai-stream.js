/** Subscribe before generateRaw. Reasoning is only a status signal, never reply text. */
function subscribeStageAiEvents(generationId, {onStream, onReasoning, onStop}) {
  const removers = [];
  let listening = true;
  const cleanup = () => {
    listening = false;
    for (const remove of removers.splice(0)) remove();
  };
  if (typeof generationId !== "string" || !generationId.trim() ||
    typeof eventOn !== "function" || typeof eventRemoveListener !== "function") return cleanup;

  const removeListener = eventRemoveListener;
  function listen(event, notify, read) {
    if (typeof event !== "string" || !event || typeof notify !== "function") return;
    const listener = (...args) => {
      if (!listening) return;
      try {
        const value = read(...args);
        if (value === undefined) return;
        const result = notify(value);
        if (result && typeof result.then === "function") Promise.resolve(result).catch(() => {});
      } catch { /* A UI callback must not interrupt generation. */ }
    };
    const remove = () => {
      // The removal map uses the original listener, not the bridge wrapper.
      try { removeListener(event, listener); } catch { /* best effort */ }
    };
    try {
      eventOn(event, listener);
      removers.push(remove);
    } catch { remove(); }
  }
  const events = typeof iframe_events === "undefined" ? undefined : iframe_events;
  const helperEvents = typeof TavernHelper === "undefined" ? undefined : TavernHelper?.iframe_events;
  const snapshot = (text, id) => id === generationId && typeof text === "string" ? text : undefined;
  listen(events?.STREAM_TOKEN_RECEIVED_FULLY ?? helperEvents?.STREAM_TOKEN_RECEIVED_FULLY, onStream, snapshot);
  // Some Tavern Helper builds emit this event but don't list it in iframe_events.
  listen(events?.REASONING_TOKEN_RECEIVED_FULLY ?? helperEvents?.REASONING_TOKEN_RECEIVED_FULLY ??
    "js_reasoning_token_received_fully", onReasoning, (text, id) => snapshot(text, id)?.trim() ? true : undefined);
  // Ignore the unscoped stop event from normal chat, which has no generation ID.
  const stopEvent = typeof tavern_events === "undefined" ? undefined : tavern_events?.GENERATION_STOPPED;
  listen(stopEvent ?? "generation_stopped", onStop, (id) => id === generationId ? true : undefined);
  return cleanup;
}

/** Detect a connection reset without logging or returning raw error details. */
function stageAiConnectionReset(error, message) {
  const reset = /\b(?:ECONNRESET|socket\s+hang\s+up)\b/i;
  const matches = (value) => typeof value === "string" && reset.test(value);
  if (matches(message)) return true;

  const seen = new Set();
  const read = (object, key) => {
    try {
      return object[key];
    } catch {
      return undefined;
    }
  };
  for (let cause = error; cause != null; cause = read(cause, "cause")) {
    if (matches(cause)) return true;
    if (typeof cause !== "object" || seen.has(cause)) break;
    seen.add(cause);
    if (matches(read(cause, "code")) || matches(read(cause, "message"))) return true;
  }
  return false;
}
