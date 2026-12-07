/**
 * Gemini API details this plugin owns: endpoint normalization, the small
 * key-probe that turns an HTTP status into a stable failure code, and the
 * masking used by the settings page. No secret ever leaves this module except
 * through the credential seam.
 */
import { createHash } from 'node:crypto';

export const DEFAULT_API_KEY_ENV = 'GEMINI_API_KEY';
export const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
export const PROBE_TIMEOUT_MS = 20000;

/** A failure with a stable code the settings page can translate. */
export class GeminiError extends Error {
  constructor(message, code, details = undefined) {
    super(message);
    this.name = 'GeminiError';
    this.code = code;
    this.details = details;
  }
}

/** Never render the full key; the page and logs only see this shape. */
export function maskApiKey(key) {
  if (typeof key !== 'string' || key.length === 0) return '';
  if (key.length <= 8) return '••••';
  return `${key.slice(0, 4)}…${key.slice(-4)}`;
}

/** Stable identity for one key, so verification is never carried across a rotation. */
export function keyFingerprint(key) {
  return createHash('sha256').update(String(key)).digest('hex');
}

/**
 * Trim trailing slashes and refuse anything that is not an http(s) URL, because
 * a malformed endpoint would otherwise only surface as an opaque fetch failure.
 */
export function normalizeBaseUrl(value) {
  const trimmed = String(value ?? '').trim().replace(/\/+$/, '');
  let url;
  try {
    url = new URL(trimmed);
  } catch {
    throw new GeminiError('Gemini API 地址无效，请检查插件配置里的 baseUrl。', 'GEMINI_ENDPOINT_INVALID');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new GeminiError('Gemini API 地址必须是 http 或 https。', 'GEMINI_ENDPOINT_INVALID');
  }
  return trimmed;
}

/**
 * One authenticated GET against the Gemini API with the status mapping every
 * settings-page operation shares.
 * @param {string} url - absolute URL.
 * @param {string} apiKey - key sent as `x-goog-api-key` (never in the URL).
 * @param {AbortSignal | undefined} signal - caller cancellation.
 * @returns {Promise<unknown>} parsed JSON body.
 */
async function requestJson({ url, apiKey, signal, timeoutMs, fetchImpl }) {
  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal === undefined ? timeout : AbortSignal.any([signal, timeout]);
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: { 'x-goog-api-key': apiKey, accept: 'application/json' },
      signal: combined,
    });
  } catch (error) {
    if (error?.name === 'AbortError' && signal?.aborted) {
      throw new GeminiError('操作已取消。', 'GEMINI_CANCELLED');
    }
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new GeminiError('连接 Gemini 超时，请检查网络或代理后重试。', 'GEMINI_TIMEOUT');
    }
    throw new GeminiError('无法连接 Gemini API，请检查网络或代理。', 'GEMINI_UNREACHABLE');
  }
  if (response.ok) {
    try {
      return await response.json();
    } catch {
      return undefined;
    }
  }
  if (response.status === 400 || response.status === 401 || response.status === 403) {
    throw new GeminiError('Gemini API Key 无效或没有权限，请到 Google AI Studio 重新生成。', 'GEMINI_KEY_INVALID');
  }
  if (response.status === 404) {
    throw new GeminiError('Gemini 接口地址不存在，请检查插件配置里的 baseUrl（形如 …/v1beta）。', 'GEMINI_ENDPOINT_NOT_FOUND');
  }
  if (response.status === 429) {
    throw new GeminiError('Gemini 暂时限流，请稍后重试。', 'GEMINI_RATE_LIMITED');
  }
  throw new GeminiError(`Gemini 返回了 HTTP ${response.status}，请稍后重试。`, 'GEMINI_REQUEST_FAILED');
}

/**
 * Ask the listing endpoint whether this key works. `GET /models?pageSize=1` is
 * the cheapest authenticated call the Generative Language API offers: it costs
 * no tokens and no quota, and it fails with the same status codes inference
 * would.
 * @param {object} options
 * @param {string} options.baseUrl - API root, including the version segment.
 * @param {string} options.apiKey - candidate key.
 * @param {AbortSignal} [options.signal] - caller cancellation.
 * @returns {Promise<{ ok: true, modelCount: number | null }>}
 */
export async function probeGemini({ baseUrl, apiKey, signal, timeoutMs = PROBE_TIMEOUT_MS, fetchImpl = fetch }) {
  const root = normalizeBaseUrl(baseUrl);
  const body = await requestJson({
    url: `${root}/models?pageSize=1`,
    apiKey,
    signal,
    timeoutMs,
    fetchImpl,
  });
  const modelCount = typeof body?.totalSize === 'number' ? body.totalSize : null;
  return { ok: true, modelCount };
}

/**
 * Read the models this key can call. The API caps one page at 1,000 entries and
 * this plugin does not follow `nextPageToken`, which is far above any catalog a
 * person will see in a picker.
 * @param {object} options - same contract as {@link probeGemini}.
 * @returns {Promise<unknown>} the parsed listing reply.
 */
export async function listGeminiModels({ baseUrl, apiKey, signal, timeoutMs = PROBE_TIMEOUT_MS, fetchImpl = fetch }) {
  const root = normalizeBaseUrl(baseUrl);
  return requestJson({
    url: `${root}/models?pageSize=1000`,
    apiKey,
    signal,
    timeoutMs,
    fetchImpl,
  });
}
