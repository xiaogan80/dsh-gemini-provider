/**
 * Prepare one outgoing request for Gemini.
 *
 * pi-ai folds `context.tools` into a leading system message's `toolsAdded`
 * before the protocol implementation runs (`normalizeContext`), so sanitizing
 * only `context.tools` would silently do nothing on the real dispatch path.
 * Both places are handled here, together with the replayed tool history.
 */
import { sanitizeTools } from './tool-schema.js';
import { sanitizeForeignToolHistory } from './history.js';

/** Sanitize the tool list carried by one system message. */
function sanitizeSystemMessage(message) {
  let updated = message;
  if (Array.isArray(message.toolsAdded) && message.toolsAdded.length > 0) {
    updated = { ...updated, toolsAdded: sanitizeTools(message.toolsAdded) };
  }
  if (Array.isArray(message.toolsRemoved) && message.toolsRemoved.length > 0) {
    // A removal only needs the name; schemas here would be forwarded verbatim.
    updated = { ...updated, toolsRemoved: message.toolsRemoved.map(tool => ({ name: tool?.name })) };
  }
  return updated;
}

/**
 * @param {object} context - pi-ai request context (`systemPrompt`/`tools`/`messages`).
 * @param {{provider: string, modelId: string}} route - this route's identity.
 * @returns {object} a context safe to hand to the Gemini protocol implementation.
 */
export function prepareGeminiContext(context, { provider, modelId }) {
  if (!context || typeof context !== 'object') return context;
  let next = context;

  if (Array.isArray(context.tools) && context.tools.length > 0) {
    next = { ...next, tools: sanitizeTools(context.tools) };
  }

  if (Array.isArray(context.messages)) {
    let messages = context.messages;
    let changed = false;
    const sanitized = messages.map(message => {
      if (!message || message.role !== 'system') return message;
      const updated = sanitizeSystemMessage(message);
      if (updated !== message) changed = true;
      return updated;
    });
    if (changed) messages = sanitized;

    const repaired = sanitizeForeignToolHistory(messages, { provider, modelId });
    if (repaired !== messages) {
      messages = repaired;
      changed = true;
    }
    if (changed) next = { ...next, messages };
  }

  return next;
}
