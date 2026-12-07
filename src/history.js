/**
 * Replayed-history repair for the Gemini route.
 *
 * Gemini 3/4 attach a `thoughtSignature` to every function call and require it
 * back verbatim when the conversation continues. pi-ai only replays a signature
 * for a message produced by the same provider and model, so a conversation
 * started on another model reaches Gemini as function calls without signatures
 * — which the API rejects as `400 INVALID_ARGUMENT`.
 *
 * This module rewrites exactly those messages: a foreign assistant turn keeps
 * its text, its tool calls become one short text note, and the tool results
 * that answered those calls are dropped (an orphan function response is just as
 * invalid). Nothing produced by this route is touched.
 */
export const FOREIGN_TOOLS_NOTE = '（此前由其他模型发起的工具调用已省略；这些调用及其结果不再重放）';

function isForeignAssistant(message, { provider, modelId }) {
  return message?.provider !== provider || message?.model !== modelId;
}

/**
 * @param {readonly object[]} messages - pi-ai conversation messages.
 * @param {{provider: string, modelId: string}} route - this route's identity.
 * @returns {readonly object[]} the repaired list; the input is never mutated.
 */
export function sanitizeForeignToolHistory(messages, { provider, modelId }) {
  if (!Array.isArray(messages) || messages.length === 0) return messages;
  const droppedCallIds = new Set();
  let changed = false;
  const out = [];

  for (const message of messages) {
    if (message?.role === 'assistant' && Array.isArray(message.content) && isForeignAssistant(message, { provider, modelId })) {
      const calls = message.content.filter(block => block?.type === 'toolCall');
      if (calls.length > 0) {
        changed = true;
        for (const call of calls) {
          if (typeof call.id === 'string' && call.id.length > 0) droppedCallIds.add(call.id);
        }
        const kept = message.content.filter(block => block?.type !== 'toolCall');
        out.push({
          ...message,
          content: [...kept, { type: 'text', text: FOREIGN_TOOLS_NOTE }],
        });
        continue;
      }
    }
    if (message?.role === 'toolResult' && typeof message.toolCallId === 'string' && droppedCallIds.has(message.toolCallId)) {
      changed = true;
      continue;
    }
    out.push(message);
  }

  return changed ? out : messages;
}

/** Whether a conversation would need the repair, without building the result. */
export function hasForeignToolHistory(messages, route) {
  return Array.isArray(messages)
    && messages.some(message => message?.role === 'assistant'
      && Array.isArray(message.content)
      && message.content.some(block => block?.type === 'toolCall')
      && isForeignAssistant(message, route));
}
