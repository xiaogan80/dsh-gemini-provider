/**
 * Local usage ledger built from the `usageMetadata` every Gemini response
 * carries.
 *
 * The Gemini API exposes no usage-query endpoint for an API key: quota and
 * spend live behind AI Studio / Cloud Billing (`aistudio.google.com/usage`).
 * What a request does expose is its own accounting — `promptTokenCount`,
 * `candidatesTokenCount`, `thoughtsTokenCount`, `cachedContentTokenCount`,
 * `toolUsePromptTokenCount` and `totalTokenCount` — so this ledger records
 * exactly those numbers, per request, per model and per local day.
 */

/** Extract the last `usageMetadata` from one response body (JSON or SSE). */
export function extractUsage(text) {
  if (typeof text !== 'string' || text.length === 0) return undefined;
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) {
    try {
      return normalizeUsage(JSON.parse(trimmed)?.usageMetadata);
    } catch {
      return undefined;
    }
  }
  let last;
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (payload.length === 0 || payload === '[DONE]') continue;
    try {
      const parsed = JSON.parse(payload);
      if (parsed?.usageMetadata) last = parsed.usageMetadata;
    } catch { /* a partial SSE frame is not an error here */ }
  }
  return normalizeUsage(last);
}

function count(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
}

/** Normalize one wire `usageMetadata` into the fields this ledger stores. */
export function normalizeUsage(usage) {
  if (usage === null || typeof usage !== 'object') return undefined;
  return {
    prompt: count(usage.promptTokenCount),
    candidates: count(usage.candidatesTokenCount),
    thoughts: count(usage.thoughtsTokenCount),
    cached: count(usage.cachedContentTokenCount),
    toolUse: count(usage.toolUsePromptTokenCount),
    total: count(usage.totalTokenCount),
  };
}

function emptyDay() {
  return {
    requests: 0, prompt: 0, candidates: 0, thoughts: 0, cached: 0, toolUse: 0, total: 0,
    byModel: {}, recent: [],
  };
}

function addInto(target, usage) {
  target.prompt += usage.prompt;
  target.candidates += usage.candidates;
  target.thoughts += usage.thoughts;
  target.cached += usage.cached;
  target.toolUse += usage.toolUse;
  target.total += usage.total;
}

/** Per-day, per-model, per-request token accounting, persisted as one JSON file. */
export class UsageLedger {
  constructor({ load, persist, now = Date.now, retentionDays = 7, recentLimit = 50 } = {}) {
    this.load = load;
    this.persist = persist;
    this.now = now;
    this.retentionDays = retentionDays;
    this.recentLimit = recentLimit;
    this.days = new Map();
    this.hydrated = false;
    this.saveTimer = undefined;
  }

  dayOf(at = this.now()) {
    const date = new Date(at);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }

  async hydrate() {
    if (this.hydrated) return;
    this.hydrated = true;
    try {
      const saved = await this.load?.();
      if (saved?.version !== 2 || typeof saved.days !== 'object' || saved.days === null) return;
      for (const [day, value] of Object.entries(saved.days)) {
        if (value === null || typeof value !== 'object') continue;
        const entry = emptyDay();
        for (const key of ['requests', 'prompt', 'candidates', 'thoughts', 'cached', 'toolUse', 'total']) {
          if (Number.isFinite(value[key])) entry[key] = value[key];
        }
        if (value.byModel !== null && typeof value.byModel === 'object') entry.byModel = value.byModel;
        if (Array.isArray(value.recent)) entry.recent = value.recent.slice(-this.recentLimit);
        this.days.set(day, entry);
      }
      this.prune();
    } catch { /* counters are advisory; a broken cache starts empty */ }
  }

  prune() {
    const cutoff = new Date(this.now());
    cutoff.setDate(cutoff.getDate() - this.retentionDays);
    const oldest = this.dayOf(cutoff.getTime());
    for (const day of [...this.days.keys()]) if (day < oldest) this.days.delete(day);
  }

  /**
   * Record one answered request.
   * @param {{model: string, usage?: object, at?: number, status?: number}} entry
   */
  record({ model, usage, at = this.now(), status = 200 }) {
    const day = this.dayOf(at);
    if (!this.days.has(day)) this.days.set(day, emptyDay());
    const bucket = this.days.get(day);
    const normalized = normalizeUsage(usage) ?? { prompt: 0, candidates: 0, thoughts: 0, cached: 0, toolUse: 0, total: 0 };
    bucket.requests += 1;
    addInto(bucket, normalized);
    const name = typeof model === 'string' && model.length > 0 ? model : 'unknown';
    const perModel = bucket.byModel[name] ?? { requests: 0, prompt: 0, candidates: 0, thoughts: 0, cached: 0, toolUse: 0, total: 0 };
    perModel.requests += 1;
    addInto(perModel, normalized);
    bucket.byModel[name] = perModel;
    bucket.recent.push({ at, model: name, status, ...normalized });
    if (bucket.recent.length > this.recentLimit) bucket.recent = bucket.recent.slice(-this.recentLimit);
    this.prune();
    this.scheduleSave();
  }

  scheduleSave() {
    if (this.saveTimer !== undefined) return;
    // Coalesce bursts of requests into one write.
    this.saveTimer = setTimeout(() => {
      this.saveTimer = undefined;
      this.save();
    }, 1500);
    if (typeof this.saveTimer?.unref === 'function') this.saveTimer.unref();
  }

  save() {
    try {
      const days = {};
      for (const [day, value] of this.days) days[day] = value;
      this.persist?.({ version: 2, savedAt: this.now(), days });
    } catch { /* advisory only */ }
  }

  /** The settings page reads this: today first, then a short history. */
  snapshot() {
    const today = this.dayOf();
    const bucket = this.days.get(today) ?? emptyDay();
    const byModel = Object.entries(bucket.byModel)
      .map(([model, value]) => ({ model, ...value }))
      .sort((a, b) => b.total - a.total);
    // Today always appears in the trend, even before its first request, so the
    // page does not look like yesterday is still current.
    const entries = [...this.days.entries()];
    if (!entries.some(([day]) => day === today)) entries.push([today, emptyDay()]);
    const history = entries
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .slice(0, this.retentionDays)
      .map(([day, value]) => ({ day, requests: value.requests, prompt: value.prompt, candidates: value.candidates, total: value.total }));
    return {
      day: today,
      today: {
        requests: bucket.requests,
        prompt: bucket.prompt,
        candidates: bucket.candidates,
        thoughts: bucket.thoughts,
        cached: bucket.cached,
        toolUse: bucket.toolUse,
        total: bucket.total,
      },
      byModel,
      recent: [...bucket.recent].reverse(),
      history,
    };
  }
}
