/**
 * Tool-schema translation for the Gemini route.
 *
 * DSH tool declarations are JSON Schema, and some of them (notably MCP tools)
 * carry keywords Gemini's `parametersJsonSchema` rejects or does not implement
 * — `oneOf`, `$ref`/`$defs`, `const`, annotation-only keys such as `default`
 * or `examples`. Sending one of those makes the whole request fail with
 * `400 INVALID_ARGUMENT`, so every declaration is rewritten to the subset
 * Gemini reliably accepts before dispatch.
 *
 * Losing a constraint here only makes the model's view of a tool more
 * permissive; DSH still validates the call arguments against the original
 * schema, so execution behaviour is unchanged.
 */

/** Keys dropped wholesale: unsupported combinators, references and annotations. */
const DROPPED_KEYS = new Set([
  '$schema', '$id', '$anchor', '$comment', '$ref', '$defs', 'definitions',
  'oneOf', 'anyOf', 'allOf', 'not', 'if', 'then', 'else',
  'dependentSchemas', 'dependentRequired', 'dependencies',
  'unevaluatedProperties', 'unevaluatedItems', 'patternProperties', 'propertyNames',
  'contains', 'minContains', 'maxContains',
  'examples', 'default', 'deprecated', 'readOnly', 'writeOnly',
  'contentMediaType', 'contentEncoding', 'additionalItems', 'prefixItems',
]);

/** Keywords copied through untouched when they carry a plain JSON value. */
const KEPT_KEYS = new Set([
  'type', 'properties', 'required', 'items', 'enum', 'description', 'title',
  'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum',
  'minLength', 'maxLength', 'pattern',
  'minItems', 'maxItems', 'uniqueItems', 'minProperties', 'maxProperties',
  'nullable',
]);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Collapse a JSON-Schema type union into the single type Gemini accepts. */
function normalizeType(value) {
  if (typeof value === 'string') return { type: value };
  if (!Array.isArray(value)) return undefined;
  const names = value.filter(name => typeof name === 'string');
  const nullable = names.includes('null');
  const primary = names.find(name => name !== 'null');
  if (primary === undefined) return nullable ? { type: 'string', nullable: true } : {};
  return nullable ? { type: primary, nullable: true } : { type: primary };
}

/**
 * One schema node in the accepted subset.
 * @param {unknown} schema - source node.
 * @param {number} depth - recursion guard; tool schemas are shallow.
 * @returns {Record<string, unknown>}
 */
export function sanitizeSchema(schema, depth = 0) {
  if (!isPlainObject(schema) || depth > 12) return {};
  const out = {};
  for (const [key, value] of Object.entries(schema)) {
    if (DROPPED_KEYS.has(key)) continue;
    if (key === 'const') {
      // Gemini has no `const`; an enum of one value says the same thing.
      if (value !== undefined) out.enum = [value];
      continue;
    }
    if (key === 'type') {
      const normalized = normalizeType(value);
      if (normalized !== undefined) Object.assign(out, normalized);
      continue;
    }
    if (key === 'properties') {
      if (!isPlainObject(value)) continue;
      const properties = {};
      for (const [name, child] of Object.entries(value)) properties[name] = sanitizeSchema(child, depth + 1);
      out.properties = properties;
      continue;
    }
    if (key === 'items') {
      out.items = Array.isArray(value)
        ? sanitizeSchema(value[0], depth + 1)
        : sanitizeSchema(value, depth + 1);
      continue;
    }
    if (key === 'additionalProperties') {
      // Gemini accepts the boolean form only; the object form means "extra
      // properties allowed", which is the boolean `true`.
      out.additionalProperties = value !== false;
      continue;
    }
    if (key === 'format') continue;
    if (KEPT_KEYS.has(key)) out[key] = value;
  }
  if (out.type === 'object' && out.properties === undefined) out.properties = {};
  return out;
}

/**
 * Rewrite every declaration of one tool list.
 * @param {readonly {name: string, description?: string, parameters?: unknown}[]} tools
 * @returns {readonly {name: string, description?: string, parameters: Record<string, unknown>}[]}
 */
export function sanitizeTools(tools) {
  if (!Array.isArray(tools) || tools.length === 0) return tools;
  return tools.map(tool => {
    if (!isPlainObject(tool)) return tool;
    // Only name/description/parameters reach the wire, and `strict` must not:
    // it switches Gemini into VALIDATED function calling, which then rejects
    // declarations that are not strict-schema complete.
    return { name: tool.name, description: tool.description, parameters: sanitizeSchema(tool.parameters) };
  });
}

/** Whether a schema still carries a keyword Gemini rejects. */
export function hasUnsupportedKeywords(schema, depth = 0) {
  if (!isPlainObject(schema) || depth > 12) return false;
  for (const [key, value] of Object.entries(schema)) {
    if (DROPPED_KEYS.has(key) && key !== '$comment') return true;
    if (key === 'const') return true;
    if (key === 'properties' && isPlainObject(value)) {
      if (Object.values(value).some(child => hasUnsupportedKeywords(child, depth + 1))) return true;
    }
    if (key === 'items' && isPlainObject(value) && hasUnsupportedKeywords(value, depth + 1)) return true;
    if (key === 'items' && Array.isArray(value) && value.some(child => hasUnsupportedKeywords(child, depth + 1))) return true;
  }
  return false;
}
