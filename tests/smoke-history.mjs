// Unit tests for replayed-history repair.
// Run: node tests/smoke-history.mjs
import assert from 'node:assert/strict';
import { FOREIGN_TOOLS_NOTE, hasForeignToolHistory, sanitizeForeignToolHistory } from '../src/history.js';

const route = { provider: 'gemini', modelId: 'gemini-4-neon' };

const messages = [
  { role: 'user', content: '把插件装好' },
  {
    role: 'assistant', provider: 'opencode-go-subscription', model: 'deepseek-v4.1-flash',
    content: [
      { type: 'text', text: '我来改文件。' },
      { type: 'toolCall', id: 'call_1', name: 'edit', arguments: { file_path: 'a.ts' } },
      { type: 'toolCall', id: 'call_2', name: 'pwsh', arguments: { command: 'ls' } },
    ],
  },
  { role: 'toolResult', toolCallId: 'call_1', toolName: 'edit', content: [{ type: 'text', text: 'ok' }] },
  { role: 'toolResult', toolCallId: 'call_2', toolName: 'pwsh', content: [{ type: 'text', text: 'ok' }] },
  { role: 'user', content: '继续' },
  {
    role: 'assistant', provider: 'gemini', model: 'gemini-4-neon',
    content: [
      { type: 'text', text: '好的。' },
      { type: 'toolCall', id: 'call_3', name: 'read', arguments: { file_path: 'a.ts' }, thoughtSignature: 'sig' },
    ],
  },
  { role: 'toolResult', toolCallId: 'call_3', toolName: 'read', content: [{ type: 'text', text: 'contents' }] },
];

assert.equal(hasForeignToolHistory(messages, route), true);

const repaired = sanitizeForeignToolHistory(messages, route);
assert.equal(repaired.length, 5, 'two orphan tool results must be dropped');
assert.equal(repaired[0].role, 'user');
// The foreign assistant turn keeps its text and gains the note instead of calls.
assert.equal(repaired[1].content.length, 2);
assert.equal(repaired[1].content[0].text, '我来改文件。');
assert.equal(repaired[1].content[1].type, 'text');
assert.equal(repaired[1].content[1].text, FOREIGN_TOOLS_NOTE);
assert.equal(repaired[1].content.some(block => block.type === 'toolCall'), false);
// The current model's own signed tool call survives untouched.
const own = repaired.find(message => message.role === 'assistant' && message.provider === 'gemini');
assert.equal(own.content.some(block => block.type === 'toolCall' && block.thoughtSignature === 'sig'), true);
assert.equal(repaired.some(message => message.role === 'toolResult' && message.toolCallId === 'call_3'), true);

// Nothing to repair returns the same array instance (no needless copies).
const clean = [{ role: 'user', content: 'hi' }];
assert.equal(sanitizeForeignToolHistory(clean, route), clean);
assert.equal(hasForeignToolHistory(clean, route), false);

// A foreign assistant turn with tool calls only becomes a single note.
const onlyCalls = sanitizeForeignToolHistory([{
  role: 'assistant', provider: 'openai', model: 'gpt-x',
  content: [{ type: 'toolCall', id: 'c9', name: 'bash', arguments: {} }],
}], route);
assert.equal(onlyCalls[0].content.length, 1);
assert.equal(onlyCalls[0].content[0].text, FOREIGN_TOOLS_NOTE);

// Degenerate inputs are returned unchanged.
assert.deepEqual(sanitizeForeignToolHistory(undefined, route), undefined);
assert.deepEqual(sanitizeForeignToolHistory([], route), []);
assert.equal(hasForeignToolHistory(undefined, route), false);

console.log('history ok: foreign tool calls replaced by a note, orphan results dropped');
