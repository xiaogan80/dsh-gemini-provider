/**
 * Where the Gemini API key comes from, in the order the settings page explains:
 * a literal plugin-config value, then the Harness credential store (which also
 * covers the inherited environment), then the raw process environment.
 *
 * The value is resolved per operation, so rotating the stored key takes effect
 * on the next request without a restart.
 */
import { DEFAULT_API_KEY_ENV, GeminiError, maskApiKey } from './gemini-api.js';

const REF_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** The credential-reference grammar the Harness store accepts. */
export function credentialRef(value) {
  if (typeof value !== 'string' || !REF_PATTERN.test(value)) {
    throw new GeminiError(`凭据名 "${value}" 不合法：只能使用字母、数字和下划线，且不能以数字开头。`, 'GEMINI_CREDENTIAL_REF_INVALID');
  }
  return value;
}

export class ApiKeySource {
  constructor({ credentials, apiKey, apiKeyEnv = DEFAULT_API_KEY_ENV, env = process.env } = {}) {
    this.credentials = credentials;
    this.apiKey = typeof apiKey === 'string' && apiKey.trim() ? apiKey.trim() : undefined;
    this.apiKeyEnv = apiKeyEnv ?? DEFAULT_API_KEY_ENV;
    this.env = env;
  }

  ref() {
    try { return credentialRef(this.apiKeyEnv); } catch { return undefined; }
  }

  /** @returns {Promise<{ key: string, source: string }>} */
  async read() {
    if (this.apiKey) return { key: this.apiKey, source: 'plugin-config' };
    const ref = this.ref();
    if (ref && typeof this.credentials?.resolve === 'function') {
      const hit = await this.credentials.resolve(ref);
      if (hit?.value) return { key: hit.value, source: hit.source ?? 'credentials' };
    }
    const inherited = this.env?.[this.apiKeyEnv];
    if (typeof inherited === 'string' && inherited) return { key: inherited, source: 'environment' };
    throw new GeminiError('还没有可用的 Gemini API Key。请在设置 → Google Gemini 中填写，或配置 GEMINI_API_KEY。', 'GEMINI_AUTH_REQUIRED');
  }

  /**
   * Describe the current key without its value, and whether this page may write
   * a replacement: a literal config key or an environment-provided key is
   * read-only here, because another layer would keep overriding it.
   */
  async describe() {
    const ref = this.ref();
    if (!ref) {
      return { configured: false, source: null, writable: false, label: '' };
    }
    let info;
    if (typeof this.credentials?.describe === 'function') {
      try { info = await this.credentials.describe(ref); } catch { info = undefined; }
    }
    let resolved;
    try { resolved = await this.read(); } catch { resolved = undefined; }
    return {
      configured: Boolean(resolved),
      source: resolved?.source ?? null,
      label: resolved ? maskApiKey(resolved.key) : '',
      writable: Boolean(typeof this.credentials?.set === 'function' && !this.apiKey && (info ? info.writable : true)),
    };
  }

  async store(key) {
    if (typeof key !== 'string' || !key.trim()) {
      throw new GeminiError('API Key 不能为空。', 'GEMINI_KEY_INVALID');
    }
    const ref = this.ref();
    if (!ref || typeof this.credentials?.set !== 'function') {
      throw new GeminiError('Harness 凭据服务不可用，无法保存 API Key。请改用环境变量 GEMINI_API_KEY。', 'GEMINI_CREDENTIALS_UNAVAILABLE');
    }
    await this.credentials.set(ref, key.trim());
  }

  async clear() {
    const ref = this.ref();
    if (!ref || typeof this.credentials?.unset !== 'function') {
      throw new GeminiError('Harness 凭据服务不可用，无法移除 API Key。', 'GEMINI_CREDENTIALS_UNAVAILABLE');
    }
    await this.credentials.unset(ref);
  }
}
