/**
 * Google Gemini as a DeepSeek Harness model provider.
 *
 * The plugin owns one LLM route (`gemini`) built from pi-ai's own `google`
 * provider catalog (endpoint, wire protocol, model metadata), and it owns the
 * credential: a key typed into this plugin's settings page is stored in the
 * Harness credential store, never in configuration, and resolved on every
 * request. Requests go straight to the official Generative Language API, so no
 * gateway or relay sits in between.
 *
 * Beyond the bundled catalog, `GET /models` is read once per key so a model
 * released after this Harness build (a new Gemini 4 variant, for example) is
 * still callable: known ids keep their bundled metadata and unknown ids are
 * adopted with conservative limits.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import Schema from '@deepseek-ai/schemastery';
import { PiAiAdapter } from '@deepseek-ai/dsh-llm-pi-ai';
import { LlmError, resolveImageAttachmentAccess, resolveRetryPolicy } from '@deepseek-ai/dsh-llm';
import { clientRequestSchema } from '@deepseek-ai/dsh-client-connection';
import { googleProvider } from '@earendil-works/pi-ai/providers/google';
import { ApiKeySource } from './key-source.js';
import {
  DEFAULT_API_KEY_ENV,
  DEFAULT_BASE_URL,
  GeminiError,
  keyFingerprint,
  listGeminiModels,
  normalizeBaseUrl,
  probeGemini,
} from './gemini-api.js';
import {
  cacheDirectory,
  mergeCatalog,
  readCatalogCache,
  readModelListing,
  writeCatalogCache,
} from './model-catalog.js';
import { UsageLedger, extractUsage } from './usage-ledger.js';
import { sanitizeTools } from './tool-schema.js';
import { bisectRequest } from './diagnose.js';
import { prepareGeminiContext } from './request-context.js';

export const name = 'dsh-gemini-provider';
export const inject = ['llm', 'connection'];

/** Harness route id. Distinct from pi-ai's catalog route `google`, which stays untouched. */
export const PROVIDER = 'gemini';
export const DISPLAY_NAME = 'Google Gemini';
export const ROUTE_PREFIX = '/api/gemini-provider';
export const ENDPOINTS = ['state', 'login', 'logout', 'verify', 'refresh', 'selftest', 'bisect'];

export const Config = Schema.object({
  enabled: Schema.boolean().default(true).description('Enable the Gemini connection in Harness').volatile(),
  apiKeyEnv: Schema.string().default(DEFAULT_API_KEY_ENV).description('Credential name that holds the API key (store or environment)'),
  baseUrl: Schema.string().default(DEFAULT_BASE_URL).description('Gemini API root, including the version segment'),
  apiKey: Schema.string().description('Literal Gemini API key; prefer the credential store or the environment'),
  selectedModelIds: Schema.union([Schema.const(null), Schema.array(Schema.string())])
    .default(null)
    .description('Model ids shown in the chat model picker; null shows every model')
    .volatile(),
});

/** Read a whether-style config field that may be volatile. */
function valueOf(field, fallback) {
  const current = typeof field?.get === 'function' ? field.get() : field;
  return current === undefined ? fallback : current;
}

function isEnabled(config) {
  return valueOf(config.enabled, true) !== false;
}

function selectedIds(config) {
  const value = valueOf(config.selectedModelIds, null);
  return Array.isArray(value) ? value : null;
}

/** Tag every model with this plugin's route id so the picker groups them. */
function tagModels(models) {
  return models.map(model => ({ ...model, provider: PROVIDER }));
}

let baselineModels;
/** The pi-ai Google catalog this build ships, tagged once. */
function baseline() {
  baselineModels ??= tagModels(googleProvider().getModels());
  return baselineModels;
}

/** Bundled plus discovered models, before the user's selection narrows them. */
function mergedCatalog(discovery) {
  return mergeCatalog(baseline(), discovery.discovered, PROVIDER);
}

/** The models this route advertises right now. */
function catalog(config, discovery) {
  const models = mergedCatalog(discovery);
  const ids = selectedIds(config);
  if (ids === null) return models;
  const selected = new Set(ids);
  return models.filter(model => selected.has(model.id));
}

function toModelInfo(model) {
  return {
    id: model.id,
    name: model.name ?? model.id,
    contextWindow: model.contextWindow ?? null,
    maxTokens: model.maxTokens ?? null,
    reasoning: Boolean(model.reasoning),
  };
}

/**
 * The pi-ai provider for this route. Catalog metadata (endpoint, protocol,
 * names, limits, thinking levels) stays pi-ai's; only identity, the endpoint
 * override, the model selection and the credential handoff are ours.
 */
function buildProvider(source, config, discovery) {
  const native = googleProvider();
  const provider = {
    ...native,
    id: PROVIDER,
    name: DISPLAY_NAME,
    baseUrl: normalizeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL),
    auth: {
      apiKey: {
        name: 'Gemini API key',
        resolve: async () => {
          if (!isEnabled(config)) {
            throw new GeminiError('Gemini 连接已停用，请在设置 → Google Gemini 中启用。', 'GEMINI_DISABLED');
          }
          const auth = await source.read();
          return { auth: { apiKey: auth.key }, source: auth.source };
        },
      },
    },
    getModels: () => catalog(config, discovery),
  };
  // Pass the prepared request through; the returned stream is pi-ai's own.
  return {
    ...provider,
    stream: (model, context, options) => provider.stream(model, geminiContext(context, model), options),
    streamSimple: (model, context, options) => provider.streamSimple(model, geminiContext(context, model), options),
  };
}

/**
 * Prepare a request for Gemini: rewrite tool declarations into the accepted
 * JSON-Schema subset, and repair replayed history that carries tool calls from
 * another provider (Gemini 3/4 require their thought signatures back verbatim).
 */
function geminiContext(context, model) {
  return prepareGeminiContext(context, {
    provider: PROVIDER,
    modelId: typeof model?.id === 'string' ? model.id : '',
  });
}

/** One frozen profile per operation; the adapter rebuilds its collection from it. */
function createAdapter(ctx, config, source, discovery) {
  const profiles = () => new Map([[PROVIDER, {
    provider: PROVIDER,
    displayName: DISPLAY_NAME,
    piProvider: buildProvider(source, config, discovery),
    transport: 'sse',
    streamIdleTimeoutMs: 300_000,
    maxRequestImageBytes: 20 * 1024 * 1024,
    requestImagePixelBudget: 4 * 1024 * 1024,
    requestImageMaxBytes: 1024 * 1024,
    retryPolicy: resolveRetryPolicy({ mode: 'normal', maxRetries: 2 }, name),
    configuredMaxTokens: new Map(),
    modelErrors: new Map(),
  }]]);
  return new PiAiAdapter({
    profiles,
    // Deferring to pi-ai's own provider auth keeps this route readable before a
    // key exists: the model picker still lists the catalog, and only a request
    // fails, with the message the settings page explains.
    resolveApiKey: async () => undefined,
    auth: {
      credentials: {
        read: async () => undefined,
        list: async () => [],
        modify: async () => {
          throw new LlmError('Gemini 的 API Key 由本插件管理，请在设置 → Google Gemini 中填写。', 'GEMINI_AUTH_REQUIRED');
        },
        delete: async () => {},
      },
      authContext: { env: async () => undefined, fileExists: async () => false },
    },
    resolveAttachments: () => ctx.get('attachments'),
    resolveImageAccess: (attachments, ref) => resolveImageAttachmentAccess(
      attachments,
      path => ctx.get('fs')?.processPathFromHostPath(path),
      ref,
    ),
    onReplayDegrade: () => ctx.logger.warn('Gemini response history fell back to provider-neutral content.'),
  });
}

/** Per-route discovery state, kept in the plugin closure. */
function createDiscovery() {
  return { discovered: [], at: null, error: null, key: null, cacheTried: false };
}

/** Load the cached catalog for the key that is configured right now. */
async function hydrateCache(source, discovery) {
  if (discovery.cacheTried) return;
  discovery.cacheTried = true;
  try {
    const auth = await source.read();
    const cached = await readCatalogCache(keyFingerprint(auth.key));
    if (cached === undefined) return;
    discovery.discovered = cached;
    discovery.key = keyFingerprint(auth.key);
    discovery.at = null;
  } catch { /* no credential yet; discovery stays empty until one is entered */ }
}

/**
 * Read `GET /models` for the current key and publish the merged catalog.
 * Discovery failure never hides the bundled catalog; it is reported beside it.
 */
async function refreshDiscovery(source, config, discovery, republish) {
  const auth = await source.read();
  const body = await listGeminiModels({
    baseUrl: normalizeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL),
    apiKey: auth.key,
  });
  const listed = readModelListing(body);
  discovery.discovered = listed;
  discovery.key = keyFingerprint(auth.key);
  discovery.at = Date.now();
  discovery.error = null;
  await writeCatalogCache(discovery.key, listed);
  republish?.();
  return listed;
}

function usageStore() {
  const path = join(cacheDirectory(), 'usage.json');
  return {
    load: async () => {
      try { return JSON.parse(await readFile(path, 'utf8')); } catch { return undefined; }
    },
    persist: saved => {
      void (async () => {
        try {
          await mkdir(cacheDirectory(), { recursive: true });
          await writeFile(path, JSON.stringify(saved, null, 2));
        } catch { /* advisory only */ }
      })();
    },
  };
}

/**
 * Build the settings-page payload. It carries no secret: the masked label and
 * the source name are all the page ever sees.
 */
async function describeState(source, config, discovery, context, capture) {
  const enabled = isEnabled(config);
  let baseUrl = DEFAULT_BASE_URL;
  let endpointError = null;
  try {
    baseUrl = normalizeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL);
  } catch (error) {
    endpointError = error.code ?? 'GEMINI_ENDPOINT_INVALID';
  }
  const credential = await source.describe().catch(() => ({ configured: false, source: null, writable: false, label: '' }));
  const available = mergedCatalog(discovery);
  const ids = selectedIds(config);
  return {
    provider: PROVIDER,
    displayName: DISPLAY_NAME,
    enabled,
    configured: credential.configured,
    credential: credential.configured
      ? { label: credential.label, source: credential.source, writable: credential.writable }
      : null,
    baseUrl,
    endpointError,
    error: credential.configured ? null : 'GEMINI_AUTH_REQUIRED',
    verifiedAt: credential.configured ? context.verification?.at ?? null : null,
    selectedModelIds: ids,
    models: {
      bundled: baseline().length,
      discovered: discovery.discovered.length,
      available: available.map(toModelInfo),
    },
    discovery: {
      at: discovery.at,
      error: discovery.error,
      configured: credential.configured,
    },
    usage: context.ledger.snapshot(),
    debug: {
      captured: typeof capture?.body === 'string' && capture.body.length > 0,
      at: capture?.at ?? null,
      model: capture?.model ?? null,
      bytes: capture?.body?.length ?? 0,
    },
  };
}

/**
 * Ask one model two questions, cheapest first, so a failing request can be
 * attributed instead of guessed at:
 *
 *  1. `minimal` — just `generateContent` with a 16-token cap. If this fails the
 *     model, endpoint or key cannot serve it at all.
 *  2. `configured` — the same request plus this plugin's generation settings
 *     (`maxOutputTokens` from the model and the thinking level pi-ai sends for
 *     Gemini 3/4). If only this fails, the request shape is wrong, not the
 *     model.
 *
 * Both passing while real conversations still fail points at the replayed
 * history (foreign tool calls without Gemini thought signatures), which no
 * generation setting can fix.
 */
async function selftest(source, config, discovery, modelId) {
  const auth = await source.read();
  const base = normalizeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL);
  const model = mergedCatalog(discovery).find(candidate => candidate.id === modelId);
  const url = `${base}/models/${encodeURIComponent(modelId)}:generateContent`;
  const probes = [];
  const probe = async (name, body) => {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'x-goog-api-key': auth.key, 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      });
      const text = await response.text();
      probes.push({
        name,
        status: response.status,
        ok: response.ok,
        detail: text.slice(0, response.ok ? 300 : 800),
      });
      return response.ok;
    } catch (error) {
      const timeout = error?.name === 'TimeoutError' || error?.name === 'AbortError';
      probes.push({
        name,
        status: 0,
        ok: false,
        detail: timeout ? '该探针 30 秒内没有响应（网络或代理问题，不是 Gemini 的判定）' : (error?.message ?? String(error)),
      });
      return false;
    }
  };

  // No generationConfig at all: a tiny maxOutputTokens competes with Gemini 3/4
  // thinking tokens and can itself be rejected, which would hide the answer.
  const minimal = await probe('minimal', {
    contents: [{ role: 'user', parts: [{ text: 'ping' }] }],
  });
  if (minimal) {
    const configured = await probe('configured', {
      contents: [{ role: 'user', parts: [{ text: 'ping' }] }],
      generationConfig: {
        maxOutputTokens: model?.maxTokens ?? 32768,
        thinkingConfig: { includeThoughts: true, thinkingLevel: 'LOW' },
      },
    });
    // The session request always carries tool declarations; this probe proves
    // whether the model accepts the function-calling shape we send at all.
    if (configured) {
      await probe('tools', {
        contents: [{ role: 'user', parts: [{ text: '用工具查一下巴黎现在的天气。' }] }],
        tools: [{
          functionDeclarations: [{
            name: 'get_weather',
            description: 'Get the current weather for one city.',
            parametersJsonSchema: {
              type: 'object',
              properties: { city: { type: 'string' } },
              required: ['city'],
              additionalProperties: false,
            },
          }],
        }],
        toolConfig: { functionCallingConfig: { mode: 'VALIDATED' } },
        generationConfig: { maxOutputTokens: 64 },
      });
      // The negative control: a declaration with `oneOf` and `const`, the two
      // keywords DSH/MCP schemas actually carry. If this fails while `tools`
      // passed, the session's 400 is explained by tool declarations alone.
      await probe('unsupported', {
        contents: [{ role: 'user', parts: [{ text: '用工具查一下天气。' }] }],
        tools: [{
          functionDeclarations: [{
            name: 'lookup',
            description: 'Look something up.',
            parametersJsonSchema: {
              type: 'object',
              properties: {
                target: { oneOf: [{ type: 'string' }, { type: 'number' }] },
                mode: { const: 'fast' },
              },
              required: ['target'],
            },
          }],
        }],
        generationConfig: { maxOutputTokens: 64 },
      });
    }
  }
  return { model: modelId, probes };
}

/** The RPC surface the settings page uses; the envelope mirrors the other plugins' pages. */
function createRpcHandler(ctx, config, source, discovery, ledger, republish, capture) {
  const context = { verification: undefined, ledger };
  const bad = () => ({ ok: false, error: { code: 'GEMINI_BAD_REQUEST', message: '无法识别的 Gemini 操作。', details: {} } });
  const fail = error => {
    const known = error instanceof GeminiError;
    return {
      ok: false,
      error: {
        code: known ? error.code : 'GEMINI_OPERATION_FAILED',
        message: known ? error.message : '操作未完成，请检查网络后重试。',
        details: {},
      },
    };
  };
  const baseUrl = () => normalizeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL);

  return async (endpoint, payload) => {
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) return bad();
    const keys = Object.keys(payload);
    if (endpoint === 'login') {
      if (keys.some(key => key !== 'key') || typeof payload.key !== 'string') return bad();
    } else if (endpoint === 'selftest') {
      if (keys.some(key => key !== 'model') || typeof payload.model !== 'string') return bad();
    } else if (!['state', 'logout', 'verify', 'refresh', 'bisect'].includes(endpoint) || keys.length) {
      return bad();
    }
    try {
      if (endpoint === 'state') {
        await hydrateCache(source, discovery);
        return { ok: true, value: await describeState(source, config, discovery, context, capture) };
      }
      if (endpoint === 'login') {
        const candidate = payload.key.trim();
        const probe = await probeGemini({ baseUrl: baseUrl(), apiKey: candidate });
        await source.store(candidate);
        context.verification = { fingerprint: keyFingerprint(candidate), at: Date.now(), modelCount: probe.modelCount };
        ctx.logger.info('Gemini API key stored after a successful probe.');
        try {
          await refreshDiscovery(source, config, discovery, republish);
        } catch (error) {
          discovery.error = error instanceof GeminiError ? error.code : 'GEMINI_DISCOVERY_FAILED';
        }
        return { ok: true, value: await describeState(source, config, discovery, context, capture) };
      }
      if (endpoint === 'verify') {
        const auth = await source.read();
        const probe = await probeGemini({ baseUrl: baseUrl(), apiKey: auth.key });
        context.verification = { fingerprint: keyFingerprint(auth.key), at: Date.now(), modelCount: probe.modelCount };
        try {
          await refreshDiscovery(source, config, discovery, republish);
        } catch (error) {
          discovery.error = error instanceof GeminiError ? error.code : 'GEMINI_DISCOVERY_FAILED';
        }
        return { ok: true, value: await describeState(source, config, discovery, context, capture) };
      }
      if (endpoint === 'refresh') {
        await refreshDiscovery(source, config, discovery, republish);
        return { ok: true, value: await describeState(source, config, discovery, context, capture) };
      }
      if (endpoint === 'selftest') {
        return { ok: true, value: await selftest(source, config, discovery, payload.model) };
      }
      if (endpoint === 'bisect') {
        if (typeof capture.body !== 'string' || capture.body.length === 0) {
          throw new GeminiError('还没有捕获到会话请求。请先把模型切到 Gemini 并发送一条消息，再点诊断。', 'GEMINI_NO_CAPTURE');
        }
        const auth = await source.read();
        const modelId = capture.model ?? 'unknown';
        return {
          ok: true,
          value: await bisectRequest({
            baseUrl: normalizeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL),
            apiKey: auth.key,
            modelId,
            body: JSON.parse(capture.body),
          }),
        };
      }
      // logout
      await source.clear();
      context.verification = undefined;
      ctx.logger.info('Gemini API key removed from the credential store.');
      return { ok: true, value: await describeState(source, config, discovery, context, capture) };
    } catch (error) {
      return fail(error);
    }
  };
}

export async function apply(ctx, config) {
  const source = new ApiKeySource({
    ...config,
    apiKeyEnv: config.apiKeyEnv ?? DEFAULT_API_KEY_ENV,
    credentials: ctx.get('credentials'),
  });
  const discovery = createDiscovery();
  const ledger = new UsageLedger(usageStore());
  await ledger.hydrate();

  // Keep the last request this route actually sent. It never leaves the Host
  // except as the structural summary the settings page prints, and it is what
  // makes "诊断最近请求" able to bisect a real failure.
  const capture = { url: null, body: null, at: null, model: null };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async function captureGeminiRequest(input, init) {
    const url = typeof input === 'string' ? input : (input && typeof input.url === 'string' ? input.url : '');
    try {
      const raw = init?.body;
      const body = typeof raw === 'string' ? raw : (raw instanceof Uint8Array ? new TextDecoder().decode(raw) : undefined);
      if (url.includes('/models/') && /:(stream)?GenerateContent/i.test(url) && typeof body === 'string') {
        capture.url = url;
        capture.body = body;
        capture.at = Date.now();
        const match = /\/models\/([^/:?]+)/.exec(url);
        capture.model = match ? decodeURIComponent(match[1]) : null;
        // Persist the exact outgoing body so a failure can be inspected without
        // another round trip through the UI. Best effort: a read-only cache must
        // never break a request.
        void (async () => {
          try {
            await mkdir(cacheDirectory(), { recursive: true });
            await writeFile(join(cacheDirectory(), 'last-request.json'), JSON.stringify({
              capturedAt: new Date(capture.at).toISOString(),
              url: capture.url,
              model: capture.model,
              body: JSON.parse(body),
            }, null, 2));
          } catch { /* advisory */ }
        })();
      }
    } catch { /* capture is advisory and must never break a request */ }

    const response = await originalFetch(input, init);
    try {
      // Only session traffic is counted: the settings page's self-test and
      // diagnosis probes are debugging traffic, not the user's usage.
      if (response.ok && /\/models\/([^/:?]+):streamGenerateContent/i.test(url)) {
        const match = /\/models\/([^/:?]+):streamGenerateContent/i.exec(url);
        const model = match ? decodeURIComponent(match[1]) : capture.model;
        void response.clone().text()
          .then(text => ledger.record({ model, usage: extractUsage(text), at: Date.now() }))
          .catch(() => ledger.record({ model, at: Date.now() }));
      }
    } catch { /* accounting must never break a request */ }
    return response;
  };
  ctx.effect(() => () => {
    if (globalThis.fetch === captureGeminiRequest) globalThis.fetch = originalFetch;
  });

  let registration;
  const republish = () => registration?.replace?.([PROVIDER]);
  const adapter = createAdapter(ctx, config, source, discovery);
  registration = ctx.llm.registerAdapter([PROVIDER], adapter);
  ctx.effect(() => () => registration?.dispose?.());

  const handle = createRpcHandler(ctx, config, source, discovery, ledger, republish, capture);
  for (const endpoint of ENDPOINTS) {
    const route = ctx.connection.fetch.register({
      path: `${ROUTE_PREFIX}/${endpoint}`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async request => {
        let parsed;
        try {
          parsed = clientRequestSchema.safeParse(await request.json());
        } catch {
          return new Response('invalid request', { status: 400 });
        }
        if (!parsed.success || parsed.data.method !== `gemini-provider/${endpoint}`) {
          return new Response('invalid request', { status: 400 });
        }
        return Response.json({
          type: 'server-response',
          rpcId: parsed.data.rpcId,
          result: await handle(endpoint, parsed.data.payload),
        });
      },
    });
    ctx.effect(() => () => route?.dispose?.());
  }

  // A volatile model selection changes what the picker may show; re-registering
  // the route is how the adapter publishes the new catalog.
  ctx.on('loader/volatile-update', () => republish());

  // A previously discovered catalog paints without a network call at boot.
  hydrateCache(source, discovery).then(() => republish()).catch(() => {});

  ctx.logger.info('Gemini provider is available; configure the API key in Settings → Google Gemini.');
}
