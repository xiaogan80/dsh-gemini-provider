// Unit tests for the usage ledger built from Gemini's usageMetadata.
// Run: node tests/smoke-usage.mjs
import assert from 'node:assert/strict';
import { UsageLedger, extractUsage, normalizeUsage } from '../src/usage-ledger.js';

// --- parsing -----------------------------------------------------------------
assert.deepEqual(normalizeUsage({
  promptTokenCount: 120, candidatesTokenCount: 40, thoughtsTokenCount: 7,
  cachedContentTokenCount: 100, toolUsePromptTokenCount: 3, totalTokenCount: 170,
}), { prompt: 120, candidates: 40, thoughts: 7, cached: 100, toolUse: 3, total: 170 });
assert.equal(normalizeUsage(undefined), undefined);
assert.deepEqual(normalizeUsage({}), { prompt: 0, candidates: 0, thoughts: 0, cached: 0, toolUse: 0, total: 0 });

// A unary JSON body.
assert.deepEqual(extractUsage('{"usageMetadata":{"promptTokenCount":10,"candidatesTokenCount":5,"totalTokenCount":15}}'), {
  prompt: 10, candidates: 5, thoughts: 0, cached: 0, toolUse: 0, total: 15,
});

// A streamed SSE body: the last frame carrying usageMetadata wins.
const sse = [
  'data: {"candidates":[{"content":{"parts":[{"text":"hi"}]}}]}',
  'data: {"usageMetadata":{"promptTokenCount":20,"candidatesTokenCount":2,"totalTokenCount":22}}',
  'data: {"usageMetadata":{"promptTokenCount":20,"candidatesTokenCount":9,"thoughtsTokenCount":4,"totalTokenCount":33}}',
  '',
].join('\n');
assert.deepEqual(extractUsage(sse), { prompt: 20, candidates: 9, thoughts: 4, cached: 0, toolUse: 0, total: 33 });
assert.equal(extractUsage('data: not json\n'), undefined);
assert.equal(extractUsage(''), undefined);

// --- ledger ------------------------------------------------------------------
let clock = new Date('2026-12-07T10:00:00').getTime();
let persisted;
const ledger = new UsageLedger({
  now: () => clock,
  load: async () => undefined,
  persist: value => { persisted = value; },
});
await ledger.hydrate();
ledger.record({ model: 'gemini-4-neon', usage: { promptTokenCount: 100, candidatesTokenCount: 20, thoughtsTokenCount: 10, totalTokenCount: 130 } });
ledger.record({ model: 'gemini-4-neon', usage: { promptTokenCount: 50, candidatesTokenCount: 5, cachedContentTokenCount: 30, totalTokenCount: 55 } });
ledger.record({ model: 'gemini-3.8-flash', usage: { promptTokenCount: 10, candidatesTokenCount: 1, totalTokenCount: 11 } });
ledger.save();

let snapshot = ledger.snapshot();
assert.equal(snapshot.day, '2026-12-07');
assert.equal(snapshot.today.requests, 3);
assert.equal(snapshot.today.prompt, 160);
assert.equal(snapshot.today.candidates, 26);
assert.equal(snapshot.today.thoughts, 10);
assert.equal(snapshot.today.cached, 30);
assert.equal(snapshot.today.total, 196);
assert.equal(snapshot.byModel[0].model, 'gemini-4-neon', 'models are ordered by total tokens');
assert.equal(snapshot.byModel[0].requests, 2);
assert.equal(snapshot.recent[0].model, 'gemini-3.8-flash', 'most recent request first');
assert.equal(snapshot.recent.length, 3);
assert.equal(persisted.version, 2);
assert.ok(persisted.days['2026-12-07']);

// A request without usage metadata still counts as a request.
ledger.record({ model: 'gemini-4-neon' });
assert.equal(ledger.snapshot().today.requests, 4);
assert.equal(ledger.snapshot().today.total, 196);

// A new local day starts a new bucket; history keeps the earlier day.
clock = new Date('2026-12-08T09:00:00').getTime();
snapshot = ledger.snapshot();
assert.equal(snapshot.day, '2026-12-08');
assert.equal(snapshot.today.requests, 0);
assert.equal(snapshot.history.length, 2);
assert.equal(snapshot.history[1].day, '2026-12-07');

// Hydration restores a saved document.
const restored = new UsageLedger({ now: () => clock, load: async () => persisted, persist: () => {} });
await restored.hydrate();
assert.equal(restored.snapshot().history.length, 2, 'today (empty) plus the saved day');
assert.equal(restored.snapshot().history[1].requests, 4);

// Retention drops days older than the window.
const old = { version: 2, days: {
  '2026-11-01': { requests: 1, prompt: 1, candidates: 1, thoughts: 0, cached: 0, toolUse: 0, total: 2, byModel: {}, recent: [] },
  '2026-12-07': { requests: 1, prompt: 1, candidates: 1, thoughts: 0, cached: 0, toolUse: 0, total: 2, byModel: {}, recent: [] },
} };
const pruned = new UsageLedger({ now: () => clock, load: async () => old, persist: () => {} });
await pruned.hydrate();
assert.deepEqual(pruned.snapshot().history.map(row => row.day), ['2026-12-08', '2026-12-07']);

console.log('usage ok: SSE/unary parsing, per-model totals, day rollover, retention');
