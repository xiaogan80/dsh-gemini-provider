// Unit test for the request bisection: a fake API rejects any body that still
// carries `oneOf`, so bisectRequest must report the tool declaration as the
// culprit and every variant without tools as passing.
// Run: node tests/smoke-diagnose.mjs
import assert from 'node:assert/strict';
import { bisectRequest } from '../src/diagnose.js';

const captured = {
  contents: [{ role: 'user', parts: [{ text: 'hi' }] }],
  systemInstruction: { parts: [{ text: 'you are a harness' }] },
  generationConfig: { maxOutputTokens: 32768, thinkingConfig: { includeThoughts: true, thinkingLevel: 'LOW' } },
  tools: [{
    functionDeclarations: [{
      name: 'lookup',
      description: 'Look up.',
      parametersJsonSchema: { type: 'object', properties: { target: { oneOf: [{ type: 'string' }] } } },
    }],
  }],
};

const calls = [];
const fakeFetch = async (url, init) => {
  const body = init.body;
  calls.push(url);
  const offending = body.includes('oneOf');
  return new Response(offending ? '{"error":{"code":400,"message":"bad"}}' : '{"candidates":[{"content":{"parts":[{"text":"ok"}]}}]}', {
    status: offending ? 400 : 200,
  });
};

const result = await bisectRequest({
  baseUrl: 'https://example.test/v1beta',
  apiKey: 'k',
  modelId: 'gemini-4-neon',
  body: captured,
  fetchImpl: fakeFetch,
});

const byName = name => result.results.find(row => row.name === name);
assert.equal(result.model, 'gemini-4-neon');
assert.equal(byName('verbatim').ok, false);
assert.equal(byName('noTools').ok, true, 'removing tools must succeed');
assert.equal(byName('noSystem').ok, false, 'systemInstruction was not the culprit');
assert.equal(byName('noGenerationConfig').ok, false, 'generationConfig was not the culprit');
assert.equal(byName('toolsOnly').ok, false);
assert.equal(byName('tool:lookup').ok, false, 'the single offending declaration is named');
assert.ok(calls.every(url => url.endsWith(':generateContent')), 'diagnosis uses the non-streaming twin');
assert.ok(calls.every(url => url.startsWith('https://example.test/v1beta/models/')));

console.log('diagnose ok: bisection names the tool declaration as the failing part');
