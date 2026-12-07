// Unit tests for the Gemini tool-schema sanitizer.
// Run: node tests/smoke-tools.mjs
import assert from 'node:assert/strict';
import { hasUnsupportedKeywords, sanitizeSchema, sanitizeTools } from '../src/tool-schema.js';

// A declaration shaped like a DSH/MCP tool: nested objects, oneOf, const,
// $ref, annotations and a JSON-Schema type union.
const messy = {
  type: 'object',
  properties: {
    target: {
      description: 'what to look up',
      oneOf: [{ type: 'string' }, { type: 'number' }],
    },
    mode: { const: 'fast' },
    tags: { type: 'array', items: { type: 'string', examples: ['a'] } },
    nested: {
      type: 'object',
      properties: {
        ref: { $ref: '#/$defs/Thing' },
        count: { type: ['integer', 'null'], default: 1 },
      },
      required: ['count'],
      additionalProperties: { type: 'string' },
    },
  },
  required: ['target'],
  additionalProperties: false,
  $schema: 'https://json-schema.org/draft/2020-12/schema',
};

assert.equal(hasUnsupportedKeywords(messy), true);

const clean = sanitizeSchema(messy);
assert.equal(hasUnsupportedKeywords(clean), false, 'sanitized schema must not keep rejected keywords');
assert.equal(clean.type, 'object');
assert.deepEqual(clean.required, ['target']);
assert.equal(clean.additionalProperties, false);
assert.equal(clean.$schema, undefined);
// oneOf collapses to an unconstrained node rather than an invalid keyword.
assert.deepEqual(clean.properties.target, { description: 'what to look up' });
// const becomes a single-value enum.
assert.deepEqual(clean.properties.mode, { enum: ['fast'] });
// Annotations that Gemini does not accept are gone; the value shape stays.
assert.deepEqual(clean.properties.tags, { type: 'array', items: { type: 'string' } });
// Nested object: $ref dropped, type union normalized, additionalProperties booleanized.
assert.deepEqual(clean.properties.nested, {
  type: 'object',
  properties: {
    ref: {},
    count: { type: 'integer', nullable: true },
  },
  required: ['count'],
  additionalProperties: true,
});

// A tool list keeps names and descriptions, and never forwards author-only keys.
const tools = sanitizeTools([
  { name: 'lookup', description: 'Look up a thing.', parameters: messy, strict: true, deferLoading: true },
  { name: 'plain', parameters: { type: 'object', properties: { text: { type: 'string' } } } },
]);
assert.equal(tools.length, 2);
assert.equal(tools[0].name, 'lookup');
assert.equal(tools[0].description, 'Look up a thing.');
assert.equal(tools[0].strict, undefined, 'strict must be dropped so Gemini stays in AUTO mode');
assert.equal(tools[0].deferLoading, undefined);
assert.deepEqual(Object.keys(tools[0]).sort(), ['description', 'name', 'parameters']);
assert.equal(hasUnsupportedKeywords(tools[0].parameters), false);
assert.deepEqual(tools[1].parameters, { type: 'object', properties: { text: { type: 'string' } } });

// Degenerate inputs must not throw.
assert.deepEqual(sanitizeSchema(undefined), {});
assert.deepEqual(sanitizeSchema([]), {});
assert.deepEqual(sanitizeTools([]), []);
assert.equal(hasUnsupportedKeywords(undefined), false);

console.log('tool schema ok: oneOf/const/$ref/annotations removed, shapes preserved');
