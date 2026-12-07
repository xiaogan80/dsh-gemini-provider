// Unit smoke tests for the Host helpers that do not depend on the Harness
// runtime: endpoint normalization, the key probe's error mapping, and the
// credential-source order. Run: node tests/smoke-host.mjs
import assert from 'node:assert/strict';

const api = await import('../src/gemini-api.js');
const { ApiKeySource } = await import('../src/key-source.js');

// --- endpoint handling -------------------------------------------------------
assert.equal(api.normalizeBaseUrl('https://generativelanguage.googleapis.com/v1beta/'), 'https://generativelanguage.googleapis.com/v1beta');
assert.throws(() => api.normalizeBaseUrl('not a url'), /无效/);
assert.throws(() => api.normalizeBaseUrl('ftp://x'), /http/);

// --- masking never leaks the key --------------------------------------------
assert.equal(api.maskApiKey('AIzaSyD-1234567890abcdef'), 'AIza…cdef');
assert.equal(api.maskApiKey('short'), '••••');
assert.equal(api.maskApiKey(''), '');

// --- probe error mapping -----------------------------------------------------
const respond = status => async () => new Response(status === 200 ? '{"totalSize":42}' : '{}', { status });
const cases = [
  [200, null],
  [400, 'GEMINI_KEY_INVALID'],
  [401, 'GEMINI_KEY_INVALID'],
  [403, 'GEMINI_KEY_INVALID'],
  [404, 'GEMINI_ENDPOINT_NOT_FOUND'],
  [429, 'GEMINI_RATE_LIMITED'],
  [500, 'GEMINI_REQUEST_FAILED'],
];
for (const [status, code] of cases) {
  if (code === null) {
    const ok = await api.probeGemini({ baseUrl: 'https://x/v1beta', apiKey: 'k', fetchImpl: respond(status) });
    assert.equal(ok.ok, true);
    assert.equal(ok.modelCount, 42);
  } else {
    await assert.rejects(
      api.probeGemini({ baseUrl: 'https://x/v1beta', apiKey: 'k', fetchImpl: respond(status) }),
      error => error.code === code,
      `status ${status} should map to ${code}`,
    );
  }
}
const network = async () => { throw Object.assign(new Error('getaddrinfo ENOTFOUND'), { name: 'TypeError' }); };
await assert.rejects(
  api.probeGemini({ baseUrl: 'https://x/v1beta', apiKey: 'k', fetchImpl: network }),
  error => error.code === 'GEMINI_UNREACHABLE',
);
const timeout = async () => { throw Object.assign(new Error('timed out'), { name: 'TimeoutError' }); };
await assert.rejects(
  api.probeGemini({ baseUrl: 'https://x/v1beta', apiKey: 'k', fetchImpl: timeout }),
  error => error.code === 'GEMINI_TIMEOUT',
);

// --- credential resolution order --------------------------------------------
function fakeCredentials(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    store,
    async resolve(ref) { return store.has(ref) ? { value: store.get(ref), source: 'file' } : undefined; },
    async describe(ref) { return { writable: true, present: store.has(ref) }; },
    async set(ref, value) { store.set(ref, value); },
    async unset(ref) { store.delete(ref); },
  };
}

{
  const credentials = fakeCredentials({ GEMINI_API_KEY: 'stored-key' });
  const source = new ApiKeySource({ credentials, env: { GEMINI_API_KEY: 'env-key' } });
  assert.deepEqual(await source.read(), { key: 'stored-key', source: 'file' });
  const described = await source.describe();
  assert.equal(described.configured, true);
  assert.equal(described.writable, true);
  assert.equal(described.label, 'stor…-key');
  await source.store('new-key');
  assert.equal(credentials.store.get('GEMINI_API_KEY'), 'new-key');
  await source.clear();
  assert.equal(credentials.store.has('GEMINI_API_KEY'), false);
  assert.deepEqual(await source.read(), { key: 'env-key', source: 'environment' });
}

{
  // A literal config key wins over every other layer and makes the page read-only.
  const credentials = fakeCredentials({ GEMINI_API_KEY: 'stored-key' });
  const source = new ApiKeySource({ credentials, apiKey: 'literal-key', env: {} });
  assert.deepEqual(await source.read(), { key: 'literal-key', source: 'plugin-config' });
  assert.equal((await source.describe()).writable, false);
}

{
  const source = new ApiKeySource({ credentials: fakeCredentials(), env: {} });
  await assert.rejects(source.read(), error => error.code === 'GEMINI_AUTH_REQUIRED');
  const described = await source.describe();
  assert.equal(described.configured, false);
}

console.log('host helpers ok: endpoint, mask, probe mapping, credential source');
