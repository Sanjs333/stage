/**
 * Subscribe before generateRaw({ generation_id: generationId, should_stream: true, ... }).
 * onStream receives the current full reply, not a delta. Call the returned cleanup
 * on success, error, or cancellation. Without events, generateRaw still returns the reply.
 */
function subscribeStageAiStream(generationId, onStream) {
  let cleanup = () => {};
  if (typeof generationId !== "string" || !generationId.trim() || typeof onStream !== "function") {
    return cleanup;
  }

  try {
    // Require targeted removal before registering anything. These functions are injected
    // into Tavern Helper scripts; they are not methods of TavernHelper.
    if (typeof eventOn !== "function" || typeof eventRemoveListener !== "function") return cleanup;
    const event = (typeof iframe_events === "undefined" ? undefined : iframe_events?.STREAM_TOKEN_RECEIVED_FULLY)
      ?? (typeof TavernHelper === "undefined" ? undefined : TavernHelper?.iframe_events?.STREAM_TOKEN_RECEIVED_FULLY);
    if (typeof event !== "string" || !event) return cleanup;

    const removeListener = eventRemoveListener;
    let notify = onStream;
    const listener = (text, id) => {
      // Older event payloads without a generation ID must not show unrelated replies.
      if (!notify || id !== generationId || typeof text !== "string") return;
      try {
        const result = notify(text);
        if (result && typeof result.then === "function") Promise.resolve(result).catch(() => {});
      } catch {
        // A preview callback must not interrupt generation or other listeners.
      }
    };
    cleanup = () => {
      if (!notify) return;
      notify = null;
      try {
        // Use the original listener directly: some Tavern Helper versions pass a
        // wrapper to the returned stop(), but the removal map uses the original.
        removeListener(event, listener);
      } catch {
        // Even if removal fails, this listener can no longer call onStream.
      }
    };
    eventOn(event, listener);
  } catch {
    // An unavailable bridge (or a partial registration) must not block generation.
    cleanup();
  }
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
