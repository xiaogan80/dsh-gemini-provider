// End-to-end request-shape check without a real API key: the wrapped provider
// is dispatched through pi-ai's own Models collection (the same path the DSH
// adapter uses), and the captured body must be free of keywords Gemini rejects.
// Run with Electron-as-node.
import assert from 'node:assert/strict';
import http from 'node:http';
import { pathToFileURL } from 'node:url';

const root = 'D:/DeepSeek Harness/resources/app.asar/dsh/node_modules';
const pi = `${root}/@earendil-works/pi-ai/dist`;
const { googleProvider } = await import(pathToFileURL(`${pi}/providers/google.js`).href);
const { builtinModels } = await import(pathToFileURL(`${pi}/providers/all.js`).href);
const { prepareGeminiContext } = await import(pathToFileURL('./src/request-context.js').href);

let captured;
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', () => {
    captured = JSON.parse(body || '{}');
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.end(`data: ${JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: 'ok' }] }, finishReason: 'STOP' }] })}\n\n`);
  });
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/v1beta`;

const native = googleProvider();
const model = { ...native.getModels()[0], id: 'gemini-4-neon', provider: 'gemini', baseUrl: base };

const wrapped = {
  ...native,
  id: 'gemini',
  name: 'Google Gemini',
  baseUrl: base,
  auth: { apiKey: { name: 'k', resolve: async () => ({ auth: { apiKey: 'k' }, source: 'test' }) } },
  getModels: () => [model],
  stream: (m, context, options) => native.stream(m, prepareGeminiContext(context, { provider: 'gemini', modelId: m.id }), options),
  streamSimple: (m, context, options) => native.streamSimple(m, prepareGeminiContext(context, { provider: 'gemini', modelId: m.id }), options),
};

const models = builtinModels();
models.clearProviders();
models.setProvider(wrapped);

const mixedSchema = {
  type: 'object',
  properties: {
    target: { oneOf: [{ type: 'string' }, { type: 'number' }] },
    mode: { const: 'fast' },
    nested: { type: 'object', properties: { ref: { $ref: '#/$defs/X' } }, additionalProperties: { type: 'string' } },
  },
  required: ['target'],
  $schema: 'https://json-schema.org/draft/2020-12/schema',
};
const context = {
  systemPrompt: 'You are a harness.',
  messages: [{ role: 'user', content: [{ type: 'text', text: 'ping' }] }],
  tools: [{ name: 'lookup', description: 'Look up.', parameters: mixedSchema, strict: true }],
};

const stream = models.streamSimple(model, context, { apiKey: 'k' });
for await (const _chunk of stream) { /* drain */ }
server.close();

assert.ok(captured, 'a request must reach the mock');
assert.equal(captured.systemInstruction !== undefined, true, 'the system prompt still travels');
const decl = captured.tools?.[0]?.functionDeclarations?.[0];
assert.ok(decl, 'the tool declaration must still be sent');
const schemaText = JSON.stringify(decl.parametersJsonSchema ?? decl.parameters ?? {});
console.log('outgoing schema:', schemaText);
for (const keyword of ['oneOf', 'const', '$ref', '$defs', '$schema', 'additionalProperties":{', 'examples']) {
  assert.equal(schemaText.includes(keyword), false, `outgoing schema must not carry ${keyword}`);
}
assert.equal(decl.name, 'lookup');
assert.equal(decl.description, 'Look up.');
assert.equal(captured.tools[0].functionDeclarations.length, 1);
console.log('dispatch ok: sanitized tool declaration reaches the wire');
