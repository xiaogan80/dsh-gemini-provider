// Integration check without a real API key: point the real pi-ai Google
// provider at a local mock server, send one request with an adopted model, and
// assert the wire body carries a thinking LEVEL (not thinkingBudget: 0) and a
// safe maxOutputTokens. Run with Electron-as-node so asar imports resolve.
import assert from 'node:assert/strict';
import http from 'node:http';
import { pathToFileURL } from 'node:url';

const root = 'D:/DeepSeek Harness/resources/app.asar/dsh/node_modules';
const pi = `${root}/@earendil-works/pi-ai/dist`;
const { googleProvider } = await import(pathToFileURL(`${pi}/providers/google.js`).href);
const { mergeCatalog, readModelListing } = await import(pathToFileURL('./src/model-catalog.js').href);

// The bundled Gemini catalog is the template source, exactly as at runtime.
const baseline = googleProvider().getModels().map(model => ({ ...model, provider: 'gemini' }));
const discovered = readModelListing({
  models: [
    { name: 'models/gemini-4-neon', displayName: 'Gemini 4 Neon', inputTokenLimit: 1048576, outputTokenLimit: 65536, supportedGenerationMethods: ['generateContent'] },
  ],
});
const models = mergeCatalog(baseline, discovered, 'gemini');
const adopted = models.find(model => model.id === 'gemini-4-neon');
assert.ok(adopted, 'the discovered model must be adopted');

let captured;
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', () => {
    captured = { url: req.url, method: req.method, body: JSON.parse(body || '{}') };
    const payload = JSON.stringify({
      candidates: [{ content: { role: 'model', parts: [{ text: 'ok' }] }, finishReason: 'STOP' }],
      usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
    });
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.end(`data: ${payload}\n\n`);
  });
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const native = googleProvider();
const mockBase = `http://127.0.0.1:${port}/v1beta`;
// pi-ai dispatches to the model's own baseUrl, so both the provider and the
// adopted model must point at the mock.
adopted.baseUrl = mockBase;
const provider = {
  ...native,
  id: 'gemini',
  name: 'Google Gemini',
  baseUrl: mockBase,
  auth: { apiKey: { name: 'test', resolve: async () => ({ auth: { apiKey: 'test-key' }, source: 'test' }) } },
  getModels: () => models,
};

const context = {
  messages: [{ role: 'user', content: [{ type: 'text', text: 'ping' }] }],
};
// `apiKey` is pi-ai's highest-priority auth override; the DSH adapter passes
// the resolved credential exactly this way.
const stream = provider.streamSimple(adopted, context, { reasoning: 'off', apiKey: 'test-key' });
for await (const chunk of stream) {
  if (chunk?.type === 'error') console.error('stream error chunk:', JSON.stringify(chunk).slice(0, 600));
}
server.close();

assert.ok(captured, 'the provider must send a request');
const config = captured.body.generationConfig ?? {};
assert.equal(config.maxOutputTokens, 32768, 'adopted output cap must be the safe bound');
assert.equal(config.thinkingConfig?.thinkingBudget, undefined, 'thinkingBudget:0 is what Gemini 4 rejects');
assert.equal(config.thinkingConfig?.thinkingLevel, 'LOW', 'Gemini 3/4 requests must carry a thinking level');
assert.equal(captured.body.tools, undefined, 'no tools in this probe');
console.log('integration ok:', captured.method, captured.url);
console.log('generationConfig:', JSON.stringify(config));
console.log('thinkingConfig:', JSON.stringify(config.thinkingConfig));
