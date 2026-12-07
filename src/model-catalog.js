/**
 * Model catalog for the Gemini route: the pi-ai bundled catalog plus whatever
 * `GET /models` reports for the caller's key.
 *
 * The bundled catalog is fixed at build time, so a model released after this
 * Harness build (for example a new Gemini 4 variant) exists on the API but not
 * in the picker. Discovery closes that gap: known ids keep their bundled
 * metadata, unknown ids are adopted with conservative limits and without
 * reasoning controls, because neither capability can be inferred from an id.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

/** Where discovered catalogs and local usage counters live. */
export function cacheDirectory() {
  return resolve(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'cache', 'dsh-gemini-provider');
}

/**
 * Read one `GET {base}/models` reply into request ids.
 *
 * The Generative Language API answers `{ models: [{ name: 'models/x', ... }] }`.
 * An entry that cannot generate content (embedding, AQA, …) is not a chat
 * route, so it is skipped instead of listed and then failing at request time.
 * @param {unknown} body - parsed JSON reply.
 * @returns {{ id: string, name: string, contextWindow: number | null, maxTokens: number | null, thinking: boolean }[]}
 */
export function readModelListing(body) {
  const entries = Array.isArray(body?.models) ? body.models : [];
  const out = [];
  const seen = new Set();
  for (const entry of entries) {
    if (entry === null || typeof entry !== 'object') continue;
    const raw = typeof entry.name === 'string' ? entry.name : '';
    const id = raw.startsWith('models/') ? raw.slice('models/'.length) : raw;
    if (!id || seen.has(id)) continue;
    const methods = Array.isArray(entry.supportedGenerationMethods) ? entry.supportedGenerationMethods : [];
    if (methods.length > 0 && !methods.includes('generateContent')) continue;
    seen.add(id);
    out.push({
      id,
      name: typeof entry.displayName === 'string' && entry.displayName ? entry.displayName : id,
      contextWindow: Number.isFinite(entry.inputTokenLimit) && entry.inputTokenLimit > 0 ? entry.inputTokenLimit : null,
      maxTokens: Number.isFinite(entry.outputTokenLimit) && entry.outputTokenLimit > 0 ? entry.outputTokenLimit : null,
      thinking: entry.thinking === true,
    });
  }
  return out;
}

/**
 * Upper bound for an adopted model's output cap.
 *
 * `generationConfig.maxOutputTokens` above the model's own cap is an
 * INVALID_ARGUMENT, while a smaller cap is always accepted, so an unknown
 * model is capped conservatively instead of guessing the largest value.
 */
const SAFE_MAX_OUTPUT_TOKENS = 32768;

/** The `N` or `N.M` in a Gemini model id, used to pick a same-generation template. */
function generationOf(id) {
  const match = /^gemini-(\d+(?:\.\d+)?)/.exec(String(id));
  return match?.[1];
}

/**
 * The bundled model whose metadata best describes a discovered id.
 *
 * Gemini's wire format is chosen from the model id (`usesGoogleThinkingLevel`
 * matches Gemini 3/4 and later by name), so an adopted model must carry the
 * same generation's thinking metadata: without a `thinkingLevelMap` pi-ai sends
 * `thinkingBudget: 0` to a Gemini 3/4 model, which those models reject with
 * `INVALID_ARGUMENT`.
 */
function templateFor(baseline, id) {
  const generation = generationOf(id);
  const gemini = baseline.filter(model => typeof model.id === 'string' && model.id.startsWith('gemini-'));
  const sameGeneration = generation === undefined ? [] : gemini.filter(model => generationOf(model.id) === generation);
  const withThinking = list => list.filter(model => model.thinkingLevelMap !== undefined);
  return [
    ...withThinking(sameGeneration),
    ...withThinking(gemini),
    ...sameGeneration,
    ...gemini,
    ...baseline,
  ][0];
}

/** A model that the bundled catalog does not describe, shaped like one it does. */
function adopt(template, entry, provider) {
  return {
    ...structuredClone(template),
    id: entry.id,
    name: entry.name,
    provider,
    contextWindow: entry.contextWindow ?? template.contextWindow,
    maxTokens: Math.min(entry.maxTokens ?? template.maxTokens, SAFE_MAX_OUTPUT_TOKENS),
    // Unknown pricing must not be presented as a real price.
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  };
}

/**
 * Merge a discovery reply into the bundled catalog.
 *
 * Order is bundled-first, then discovered extras, so an existing selection
 * keeps its list positions. A discovered id the bundle already knows keeps the
 * bundled metadata untouched.
 * @param {object[]} baseline - bundled models, already tagged with the route.
 * @param {{ id: string }[]} discovered - ids from {@link readModelListing}.
 * @param {string} provider - route id to stamp on adopted models.
 * @returns {object[]}
 */
export function mergeCatalog(baseline, discovered, provider) {
  if (!Array.isArray(discovered) || discovered.length === 0) return baseline;
  const known = new Map(baseline.map(model => [model.id, model]));
  const models = [...baseline];
  for (const entry of discovered) {
    const existing = known.get(entry.id);
    if (existing !== undefined) continue;
    const template = templateFor(baseline, entry.id);
    if (template === undefined) continue;
    models.push(adopt(template, entry, provider));
  }
  return models;
}

/** One discovered-catalog cache document, keyed by endpoint and key fingerprint. */
export async function readCatalogCache(key) {
  const path = join(cacheDirectory(), `catalog-${key}.json`);
  try {
    const parsed = JSON.parse(await readFile(path, 'utf8'));
    if (!Array.isArray(parsed?.models)) return undefined;
    return parsed.models.filter(entry => entry && typeof entry.id === 'string');
  } catch {
    return undefined;
  }
}

/** Best-effort cache write; a read-only home directory must not fail a request. */
export async function writeCatalogCache(key, models) {
  const directory = cacheDirectory();
  const path = join(directory, `catalog-${key}.json`);
  try {
    await mkdir(directory, { recursive: true });
    await writeFile(path, JSON.stringify({ version: 1, savedAt: Date.now(), models }, null, 2));
    return true;
  } catch {
    return false;
  }
}
