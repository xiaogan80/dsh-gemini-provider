// Unit smoke tests for model discovery and the local usage counter.
// Run: node tests/smoke-catalog.mjs
import assert from 'node:assert/strict';

const catalog = await import('../src/model-catalog.js');

// --- listing parsing ---------------------------------------------------------
const listing = catalog.readModelListing({
  models: [
    { name: 'models/gemini-4-hydrogen', displayName: 'Gemini 4 Hydrogen', inputTokenLimit: 1048576, outputTokenLimit: 65536, supportedGenerationMethods: ['generateContent', 'countTokens'], thinking: true },
    { name: 'models/gemini-4-neon', displayName: 'Gemini 4 Neon', inputTokenLimit: 2097152, supportedGenerationMethods: ['generateContent'] },
    { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
    { name: 'models/gemini-4-hydrogen', displayName: 'duplicate' },
    { displayName: 'no name at all' },
  ],
});
assert.deepEqual(listing.map(entry => entry.id), ['gemini-4-hydrogen', 'gemini-4-neon']);
assert.equal(listing[0].contextWindow, 1048576);
assert.equal(listing[0].maxTokens, 65536);
assert.equal(listing[1].maxTokens, null);
assert.equal(listing[0].thinking, true);

assert.deepEqual(catalog.readModelListing({}), []);
assert.deepEqual(catalog.readModelListing(null), []);
assert.deepEqual(catalog.readModelListing({ models: 'nope' }), []);

// --- merge keeps bundled metadata and adopts unknown ids ---------------------
const baseline = [
  { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', provider: 'gemini', api: 'google-generative-ai', baseUrl: 'https://x/v1beta', contextWindow: 1048576, maxTokens: 65536, reasoning: { efforts: ['low', 'high'] }, cost: { input: 1, output: 2 }, thinkingLevelMap: { off: null, minimal: null, low: 'low', medium: 'medium', high: 'high' }, type: 'chat' },
  { id: 'gemini-4-argon', name: 'Gemini 4 Argon', provider: 'gemini', api: 'google-generative-ai', baseUrl: 'https://x/v1beta', contextWindow: 1048576, maxTokens: 32768, reasoning: true, cost: { input: 3, output: 9 }, thinkingLevelMap: { off: null, minimal: null, low: 'low', medium: 'medium', high: 'high' }, type: 'chat' },
];
const merged = catalog.mergeCatalog(baseline, listing, 'gemini');
assert.equal(merged.length, 4);
assert.equal(merged[0].id, 'gemini-3.8-flash');
assert.deepEqual(merged[0].cost, { input: 1, output: 2 }, 'bundled metadata must survive');
const hydrogen = merged.find(model => model.id === 'gemini-4-hydrogen');
assert.equal(hydrogen.provider, 'gemini');
assert.equal(hydrogen.name, 'Gemini 4 Hydrogen');
assert.equal(hydrogen.contextWindow, 1048576);
// 65536 from the listing is above the model's cap and would be INVALID_ARGUMENT.
assert.equal(hydrogen.maxTokens, 32768, 'adopted models are capped conservatively');
assert.equal(hydrogen.reasoning, true, 'Gemini 4 must keep reasoning enabled');
assert.ok(hydrogen.thinkingLevelMap, 'Gemini 3/4 reject thinkingBudget:0, so the map must survive');
assert.deepEqual(hydrogen.cost, { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
const neon = merged.find(model => model.id === 'gemini-4-neon');
assert.equal(neon.maxTokens, baseline[0].maxTokens > 32768 ? 32768 : baseline[0].maxTokens);
// Idempotent: merging the same listing twice must not duplicate rows.
assert.equal(catalog.mergeCatalog(merged, listing, 'gemini').length, 4);

// A discovered id with no generation match still adopts a Gemini template.
const unknown = catalog.mergeCatalog(baseline, [{ id: 'gemini-experimental-x', name: 'Experimental' }], 'gemini');
assert.equal(unknown.length, 3);
assert.ok(unknown[2].thinkingLevelMap, 'the fallback template must still carry thinking metadata');


console.log('catalog ok: listing filter, bundled-first merge, conservative adoption');
