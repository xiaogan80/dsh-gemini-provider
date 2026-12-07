// Offline analysis of a captured request: what the sanitizer removes and how
// large the outgoing declaration payload becomes.
// Usage: node tests/inspect-capture.mjs <last-request.json>
import fs from 'node:fs';
import { hasUnsupportedKeywords, sanitizeTools } from '../src/tool-schema.js';

const path = process.argv[2];
if (!path) {
  console.error('usage: node tests/inspect-capture.mjs <last-request.json>');
  process.exit(2);
}
const doc = JSON.parse(fs.readFileSync(path, 'utf8'));
const body = doc.body ?? {};
const declarations = body.tools?.[0]?.functionDeclarations ?? [];
// The capture holds pi-ai's wire shape; the sanitizer runs a step earlier on
// `parameters`, so map it back to measure the same transformation.
const asTools = declarations.map(declaration => ({
  name: declaration.name,
  description: declaration.description,
  parameters: declaration.parametersJsonSchema ?? declaration.parameters ?? {},
}));
const clean = sanitizeTools(asTools);
const before = JSON.stringify(declarations).length;
const after = JSON.stringify(clean).length;

console.log('captured:', doc.capturedAt, 'model:', doc.model);
console.log('contents:', (body.contents ?? []).length, '| declarations:', declarations.length);
console.log('declaration bytes before:', before, '| after:', after, '| reduction:', Math.round((1 - after / before) * 100) + '%');
console.log('unsupported keyword left:', clean.some(tool => hasUnsupportedKeywords(tool.parameters)));

const sizes = clean.map(tool => [tool.name, JSON.stringify(tool.parameters).length]).sort((a, b) => b[1] - a[1]);
console.log('largest schemas:', sizes.slice(0, 3).map(([name, size]) => `${name}=${size}B`).join(', '));
console.log('description bytes:', clean.reduce((total, tool) => total + (tool.description ?? '').length, 0));
