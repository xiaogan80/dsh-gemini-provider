// Harness native lazy-CJS client entry. React is provided by the desktop shell.
window.__ModuleLoader__.load({
  id: 'dsh-gemini-provider',
  factory: require => {
    const React = require('react');
    const h = React.createElement;
    const css = `
.gemini-provider{color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.6;padding-bottom:16px}
.gemini-provider h2{font-size:22px;font-weight:600;letter-spacing:-.4px;margin:0 0 4px}
.gemini-provider h3{font-size:14px;font-weight:600;margin:0}
.gemini-provider p{margin:6px 0}
.gemini-provider .muted{color:var(--dsw-alias-label-secondary)}
.gemini-provider .small{font-size:12px}
.gemini-provider .card{border:1px solid var(--dsw-alias-border-medium,rgba(128,128,128,.2));border-radius:12px;padding:18px;margin-top:20px;background:var(--dsw-alias-bg-layer-1,transparent)}
.gemini-provider .row{display:flex;align-items:center;justify-content:space-between;gap:12px}
.gemini-provider .badge{display:inline-flex;align-items:center;gap:6px;font-size:12px;white-space:nowrap;padding:3px 9px;border-radius:999px;background:rgba(40,167,110,.1);color:#239c68}
.gemini-provider .badge.off{background:rgba(128,128,128,.12);color:var(--dsw-alias-label-secondary)}
.gemini-provider .dot{width:6px;height:6px;border-radius:50%;background:currentColor}
.gemini-provider .keyline{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-top:12px}
.gemini-provider .key{font-size:15px;font-weight:500;word-break:break-all;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.gemini-provider .buttons{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
.gemini-provider button{font:inherit;font-size:13px;font-weight:500;border:1px solid var(--dsw-alias-border-medium,rgba(128,128,128,.25));border-radius:8px;padding:7px 12px;color:inherit;background:transparent;cursor:pointer;line-height:20px}
.gemini-provider button:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.1))}
.gemini-provider button.primary{background:#4d6bfe;border-color:#4d6bfe;color:white}
.gemini-provider button:disabled{opacity:.45;cursor:default}
.gemini-provider button:focus-visible,.gemini-provider input:focus-visible{outline:2px solid #4d6bfe;outline-offset:3px}
.gemini-provider .text-button{border:0;padding:0;color:#4d6bfe;background:none}
.gemini-provider .notice{padding:12px 14px;border-radius:8px;background:rgba(77,107,254,.08);margin-top:14px}
.gemini-provider .notice.error{background:rgba(219,84,84,.09);color:var(--dsw-alias-label-primary)}
.gemini-provider .keyform{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}
.gemini-provider input[type=password]{flex:1;min-width:240px;font:inherit;font-size:13px;padding:8px 11px;border-radius:8px;border:1px solid var(--dsw-alias-border-medium,rgba(128,128,128,.3));background:transparent;color:inherit}
.gemini-provider .stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:14px}
.gemini-provider .stat-name{font-size:12px;margin-bottom:4px}
.gemini-provider .stat-value{font-size:20px;font-weight:600;line-height:1.3}
.gemini-provider .usage-table{width:100%;border-collapse:collapse;margin-top:8px;font-size:12px}
.gemini-provider .usage-table th{text-align:left;font-weight:500;color:var(--dsw-alias-label-secondary);padding:6px 8px;border-bottom:1px solid var(--dsw-alias-border-medium,rgba(128,128,128,.2))}
.gemini-provider .usage-table td{padding:6px 8px;border-bottom:1px solid var(--dsw-alias-border-medium,rgba(128,128,128,.12));word-break:break-all}
.gemini-provider .usage-table .num{text-align:right;font-variant-numeric:tabular-nums}
.gemini-provider .model-search{box-sizing:border-box;width:100%;margin-top:14px;padding:8px 10px;border:1px solid var(--dsw-alias-border-medium,rgba(128,128,128,.25));border-radius:8px;background:transparent;color:inherit;font:inherit;font-size:13px}
.gemini-provider .model-list{max-height:280px;overflow-y:auto;margin-top:10px}
.gemini-provider .model-option{display:flex;align-items:center;gap:10px;padding:9px 8px;border-radius:8px;cursor:pointer}
.gemini-provider .model-option:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.1))}
.gemini-provider .model-option input{width:16px;height:16px;margin:0;flex-shrink:0;accent-color:#4d6bfe}
.gemini-provider .model-label{display:flex;flex-direction:column;min-width:0}
.gemini-provider .model-id{overflow-wrap:anywhere}
.gemini-provider .model-check{display:flex;align-items:center;gap:10px;flex:1;min-width:0;cursor:pointer}
.gemini-provider .probe{margin-top:10px;padding:10px 12px;border-radius:8px;background:rgba(128,128,128,.06)}
.gemini-provider .probe pre{margin:6px 0 0;white-space:pre-wrap;word-break:break-word;font-size:11px;line-height:1.45;max-height:180px;overflow:auto}
.gemini-provider .footer{margin-top:20px;font-size:12px;color:var(--dsw-alias-label-secondary)}
@media(max-width:780px){.gemini-provider .row{align-items:flex-start}.gemini-provider .stats{grid-template-columns:1fr}}
`;

    const copy = {
      zh: {
        title: 'Google Gemini',
        subtitle: '接入 Gemini 官方 API，在 Harness 的会话里直接使用 Gemini 模型。',
        connected: '已连接',
        needKey: '需要 API Key',
        disabled: '已停用',
        reading: '读取中',
        unreadable: '未能读取',
        account: '连接账号',
        keyLabel: 'API Key',
        keyMissing: '尚未配置',
        keyPlaceholder: '粘贴 Gemini API Key（AIza…）',
        replacePlaceholder: '粘贴新的 Gemini API Key 以替换',
        saveKey: '保存并验证',
        saving: '正在验证…',
        verify: '验证连接',
        verifying: '正在验证…',
        remove: '移除 Key',
        removing: '正在移除…',
        enable: '启用此连接',
        disable: '停用此连接',
        toggleBusy: '正在保存…',
        source: '来源：',
        lastVerified: '最近验证 ',
        keyHint: 'Key 保存在 Harness 凭据存储中，页面与日志都不会显示完整值。创建地址：aistudio.google.com/apikey。',
        readOnlyKey: '当前 Key 来自环境变量或插件配置，此处只读；取消对应来源后才能在页面中修改。',
        usage: '用量与明细',
        usageRequests: '请求',
        usageInput: '输入 tokens',
        usageOutput: '输出 tokens',
        usageTotal: '合计 tokens',
        usageDetail: (cached, thoughts, tool) => `缓存命中 ${cached} · 其中思考 ${thoughts} · 工具声明 ${tool}`,
        usageByModel: '按模型',
        usageRecent: '最近请求',
        usageEmpty: '今天还没有经由此插件的会话请求。',
        usageHint: '数据来自每次响应的 usageMetadata（官方计费口径）。Gemini 的 API Key 没有查询额度的接口，额度与账单请到 AI Studio 的 Usage 页面查看；设置页的自检/诊断请求不计入。',
        openUsage: '打开 AI Studio · Usage →',
        exportCsv: '导出 CSV',
        colTime: '时间',
        colModel: '模型',
        colRequests: '请求',
        colInput: '输入',
        colOutput: '输出',
        colThink: '思考',
        colTotal: '合计',
        models: '模型显示',
        modelsCount: (a, b) => '已选 ' + a + ' / ' + b + ' 个模型',
        modelsSource: (a, b) => '内置 ' + a + ' 个 · 目录发现 ' + b + ' 个',
        modelsHint: '勾选后自动保存；会话的模型选择器只显示选中的 Gemini 模型。',
        modelsDefault: '默认显示全部模型，包括之后新发现的模型。',
        modelsCustom: '之后新发现到目录的模型需手动勾选。',
        selectAll: '全选',
        selectNone: '全不选',
        selectDefault: '恢复默认',
        refreshModels: '刷新模型目录',
        refreshing: '正在刷新…',
        test: '测试',
        testing: '测试中…',
        probeTitle: '自检结果：',
        probeRunning: '正在向该模型发送探针请求…',
        probeMinimal: '最小请求（不带工具、不带思考参数）',
        probeConfigured: '加上本插件的参数（输出上限 + 思考等级）',
        probeTools: '带上工具声明（VALIDATED 模式）',
        probeUnsupported: '带 oneOf/const 的旧式 schema（Gemini 不支持）',
        diagnose: '诊断最近请求',
        diagnosing: '正在诊断…',
        probeVerbatim: '原样回放会话请求',
        probeNoTools: '去掉工具声明',
        probeNoSystem: '去掉 systemInstruction',
        probeNoConfig: '去掉 generationConfig',
        probeToolsOnly: '只保留工具 + 最小内容',
        probeHint: '最小请求失败=Key/区域/模型不可用；加参数失败=请求参数问题；带工具失败=工具 schema 问题；只有「oneOf/const」失败而前几项通过，说明会话里的工具声明需要净化（本插件已在请求前自动净化）。',
        search: '搜索模型名称或 ID…',
        noMatch: '没有匹配的模型。',
        noModels: '模型目录为空。',
        hiddenAll: '已隐藏此插件的全部模型，可随时重新勾选。',
        notWritable: '当前设置暂不可写，请稍后重试。',
        savingSelection: '正在保存模型选择…',
        selectionSaved: '已保存，会话模型列表已更新。',
        selectionFailed: '模型选择未保存，请重试。',
        loginDone: '已保存 API Key，Gemini 可以用了。',
        logoutDone: '已移除保存的 API Key。',
        verifyDone: '连接正常，Gemini API 可以访问。',
        refreshDone: '模型目录已刷新。',
        stateFailed: '无法读取授权状态，请重试或重启 Harness。',
        retryRead: '重新读取状态',
        formBusy: '设置未保存，请重新打开此页面后重试。',
        discoveredNote: '目录之外的模型（例如新发布的 Gemini 4 变体）在 `GET /models` 里出现后即可调用；这些模型使用保守的上下文长度，并且不发送思考等级参数。',
        discoveryFailed: '模型目录刷新失败：',
        route: '模型路由：gemini · 官方端点 ',
        limit: 'Gemini 只接受 minimal / low / medium / high 四档思考等级；实时（live）与图片专用模型不在会话目录中。',
        errors: {
          GEMINI_AUTH_REQUIRED: '还没有可用的 Gemini API Key。填写后即可使用。',
          GEMINI_KEY_INVALID: 'API Key 无效或没有权限，请到 Google AI Studio 重新生成。',
          GEMINI_ENDPOINT_INVALID: 'Gemini API 地址无效，请检查插件配置里的 baseUrl。',
          GEMINI_ENDPOINT_NOT_FOUND: '接口地址不存在，请检查 baseUrl 是否包含 /v1beta。',
          GEMINI_RATE_LIMITED: 'Gemini 暂时限流，请稍后重试。',
          GEMINI_UNREACHABLE: '无法连接 Gemini，请检查网络或代理。',
          GEMINI_TIMEOUT: '请求超时，请检查当前网络和代理后重试。',
          GEMINI_CREDENTIALS_UNAVAILABLE: 'Harness 凭据服务不可用，无法保存或移除 API Key。',
          GEMINI_DISABLED: 'Gemini 连接已停用，请先启用。',
          GEMINI_REQUEST_FAILED: 'Gemini 请求失败，请稍后重试。',
          GEMINI_DISCOVERY_FAILED: '模型目录读取失败，已保留当前目录。',
          GEMINI_NO_CAPTURE: '还没有捕获到会话请求：先把模型切到 Gemini 发一条消息，再点诊断。',
          GEMINI_OPERATION_FAILED: '操作未完成，请检查网络后重试。',
          GEMINI_CANCELLED: '操作已取消。',
        },
      },
      en: {
        title: 'Google Gemini',
        subtitle: 'Connect the official Gemini API and use Gemini models from any Harness session.',
        connected: 'Connected',
        needKey: 'API key required',
        disabled: 'Disabled',
        reading: 'Reading',
        unreadable: 'Unavailable',
        account: 'Connection',
        keyLabel: 'API key',
        keyMissing: 'Not configured',
        keyPlaceholder: 'Paste a Gemini API key (AIza…)',
        replacePlaceholder: 'Paste a new Gemini API key to replace the current one',
        saveKey: 'Save and verify',
        saving: 'Verifying…',
        verify: 'Verify connection',
        verifying: 'Verifying…',
        remove: 'Remove key',
        removing: 'Removing…',
        enable: 'Enable this connection',
        disable: 'Disable this connection',
        toggleBusy: 'Saving…',
        source: 'Source: ',
        lastVerified: 'Last verified ',
        keyHint: 'The key is stored in the Harness credential store; neither this page nor the logs show the full value. Create one at aistudio.google.com/apikey.',
        readOnlyKey: 'This key comes from the environment or plugin configuration, so it is read-only here. Clear that source to edit it on this page.',
        usage: 'Usage detail',
        usageRequests: 'Requests',
        usageInput: 'Input tokens',
        usageOutput: 'Output tokens',
        usageTotal: 'Total tokens',
        usageDetail: (cached, thoughts, tool) => `Cached ${cached} · thinking ${thoughts} · tool declarations ${tool}`,
        usageByModel: 'By model',
        usageRecent: 'Recent requests',
        usageEmpty: 'No session request through this plugin today.',
        usageHint: 'Numbers come from each response’s usageMetadata (the billed accounting). A Gemini API key exposes no quota endpoint — see the AI Studio Usage page for quota and spend. Self-test and diagnosis probes are not counted.',
        openUsage: 'Open AI Studio · Usage →',
        exportCsv: 'Export CSV',
        colTime: 'Time',
        colModel: 'Model',
        colRequests: 'Requests',
        colInput: 'Input',
        colOutput: 'Output',
        colThink: 'Thinking',
        colTotal: 'Total',
        models: 'Models in the picker',
        modelsCount: (a, b) => a + ' of ' + b + ' models selected',
        modelsSource: (a, b) => a + ' bundled · ' + b + ' discovered',
        modelsHint: 'Changes save immediately; the chat model picker only lists the selected Gemini models.',
        modelsDefault: 'All models are shown by default, including ones discovered later.',
        modelsCustom: 'Models discovered later must be selected here.',
        selectAll: 'Select all',
        selectNone: 'Select none',
        selectDefault: 'Reset to default',
        refreshModels: 'Refresh catalog',
        refreshing: 'Refreshing…',
        test: 'Test',
        testing: 'Testing…',
        probeTitle: 'Self-test:',
        probeRunning: 'Sending a minimal request to this model…',
        probeMinimal: 'Minimal request (no tools, no thinking config)',
        probeConfigured: 'With this plugin’s settings (output cap + thinking level)',
        probeTools: 'With a tool declaration (VALIDATED mode)',
        probeUnsupported: 'With oneOf/const schema (unsupported by Gemini)',
        diagnose: 'Diagnose last request',
        diagnosing: 'Diagnosing…',
        probeVerbatim: 'Replay the session request verbatim',
        probeNoTools: 'Without tool declarations',
        probeNoSystem: 'Without systemInstruction',
        probeNoConfig: 'Without generationConfig',
        probeToolsOnly: 'Tools only, minimal content',
        probeHint: 'Minimal fails → key/region/model access; configured fails → request parameters; tools fails → tool schema; only the oneOf/const probe failing means the session’s tool declarations need sanitizing (this plugin sanitizes them before every request).',
        search: 'Search model name or id…',
        noMatch: 'No matching models.',
        noModels: 'The model catalog is empty.',
        hiddenAll: 'Every model of this plugin is hidden; select one to bring it back.',
        notWritable: 'Settings are not writable right now; try again later.',
        savingSelection: 'Saving the model selection…',
        selectionSaved: 'Saved; the chat model list is updated.',
        selectionFailed: 'The model selection was not saved; try again.',
        loginDone: 'API key saved. Gemini is ready.',
        logoutDone: 'The saved API key was removed.',
        verifyDone: 'The connection works; the Gemini API is reachable.',
        refreshDone: 'The model catalog was refreshed.',
        stateFailed: 'Cannot read the connection state; retry or restart Harness.',
        retryRead: 'Reload state',
        formBusy: 'Settings were not saved; reopen this page and retry.',
        discoveredNote: 'Models outside the bundled catalog (a newly released Gemini 4 variant, for example) become callable once `GET /models` reports them; they use conservative limits and send no thinking level.',
        discoveryFailed: 'The model catalog refresh failed: ',
        route: 'Route: gemini · official endpoint ',
        limit: 'Gemini accepts minimal / low / medium / high thinking levels; live and image-only models stay out of the chat catalog.',
        errors: {
          GEMINI_AUTH_REQUIRED: 'No Gemini API key yet. Add one to start.',
          GEMINI_KEY_INVALID: 'The API key is invalid or lacks permission; create a new one in Google AI Studio.',
          GEMINI_ENDPOINT_INVALID: 'The Gemini API endpoint is invalid; check baseUrl in the plugin configuration.',
          GEMINI_ENDPOINT_NOT_FOUND: 'The endpoint does not exist; check that baseUrl includes /v1beta.',
          GEMINI_RATE_LIMITED: 'Gemini is rate limiting right now; retry shortly.',
          GEMINI_UNREACHABLE: 'Cannot reach Gemini; check the network or proxy.',
          GEMINI_TIMEOUT: 'The request timed out; check the network and proxy, then retry.',
          GEMINI_CREDENTIALS_UNAVAILABLE: 'The Harness credential store is unavailable, so the key cannot be saved or removed.',
          GEMINI_DISABLED: 'The Gemini connection is disabled; enable it first.',
          GEMINI_REQUEST_FAILED: 'Gemini request failed; try again.',
          GEMINI_DISCOVERY_FAILED: 'The model catalog could not be read; the current catalog is kept.',
          GEMINI_NO_CAPTURE: 'No session request captured yet: switch to a Gemini model, send one message, then diagnose.',
          GEMINI_OPERATION_FAILED: 'The operation did not finish; check the network and retry.',
          GEMINI_CANCELLED: 'The operation was cancelled.',
        },
      },
    };
    const t = (typeof navigator !== 'undefined' && /^zh/i.test(navigator.language || '')) ? copy.zh : copy.en;
    const sourceLabel = source => {
      const labels = { 'plugin-config': '插件配置 / plugin config', credentials: '凭据存储 / credential store', environment: '环境变量 / environment' };
      return labels[source] ?? String(source ?? '—');
    };
    const when = value => value ? new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    const EMPTY_FORM = { writable: false, value: {} };
    /**
     * A settings RPC that never answers would leave every control disabled, so
     * each call is bounded and surfaces a retryable timeout instead.
     */
    function withTimeout(promise, ms = 15000) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Object.assign(new Error('RPC timeout'), { code: 'GEMINI_TIMEOUT' })), ms);
        promise.then(
          value => { clearTimeout(timer); resolve(value); },
          error => { clearTimeout(timer); reject(error); },
        );
      });
    }

    function UsageCard({ usage }) {
      const today = usage?.today ?? { requests: 0, prompt: 0, candidates: 0, thoughts: 0, cached: 0, toolUse: 0, total: 0 };
      const recent = usage?.recent ?? [];
      const byModel = usage?.byModel ?? [];
      const time = value => value ? new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
      function exportCsv() {
        const lines = [['time', 'model', 'prompt_tokens', 'output_tokens', 'thought_tokens', 'cached_tokens', 'total_tokens']];
        for (const row of recent) {
          lines.push([new Date(row.at).toISOString(), row.model, row.prompt, row.candidates, row.thoughts, row.cached, row.total]);
        }
        const csv = lines.map(columns => columns.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `gemini-usage-${usage?.day ?? 'today'}.csv`;
        link.click();
        URL.revokeObjectURL(url);
      }
      return h('div', { className: 'card' },
        h('div', { className: 'row' },
          h('h3', null, t.usage),
          h('span', { className: 'small muted' }, usage?.day ?? '')),
        h('div', { className: 'stats' },
          h('div', null, h('div', { className: 'stat-name muted' }, t.usageRequests), h('div', { className: 'stat-value' }, String(today.requests))),
          h('div', null, h('div', { className: 'stat-name muted' }, t.usageInput), h('div', { className: 'stat-value' }, String(today.prompt))),
          h('div', null, h('div', { className: 'stat-name muted' }, t.usageOutput), h('div', { className: 'stat-value' }, String(today.candidates + today.thoughts))),
          h('div', null, h('div', { className: 'stat-name muted' }, t.usageTotal), h('div', { className: 'stat-value' }, String(today.total)))),
        h('p', { className: 'small muted', style: { marginTop: 10 } },
          t.usageDetail(today.cached, today.thoughts, today.toolUse)),

        byModel.length > 0 && h('div', { style: { marginTop: 16 } },
          h('div', { className: 'small muted' }, t.usageByModel),
          h('table', { className: 'usage-table' },
            h('thead', null, h('tr', null,
              h('th', null, t.colModel), h('th', { className: 'num' }, t.colRequests), h('th', { className: 'num' }, t.colInput),
              h('th', { className: 'num' }, t.colOutput), h('th', { className: 'num' }, t.colTotal))),
            h('tbody', null, byModel.map(row => h('tr', { key: row.model },
              h('td', null, row.model),
              h('td', { className: 'num' }, String(row.requests)),
              h('td', { className: 'num' }, String(row.prompt)),
              h('td', { className: 'num' }, String(row.candidates + row.thoughts)),
              h('td', { className: 'num' }, String(row.total))))))),

        h('div', { style: { marginTop: 16 } },
          h('div', { className: 'row' },
            h('div', { className: 'small muted' }, t.usageRecent),
            recent.length > 0 && h('button', { className: 'text-button small', onClick: exportCsv }, t.exportCsv)),
          recent.length === 0
            ? h('p', { className: 'small muted' }, t.usageEmpty)
            : h('table', { className: 'usage-table' },
              h('thead', null, h('tr', null,
                h('th', null, t.colTime), h('th', null, t.colModel),
                h('th', { className: 'num' }, t.colInput), h('th', { className: 'num' }, t.colOutput),
                h('th', { className: 'num' }, t.colThink), h('th', { className: 'num' }, t.colTotal))),
              h('tbody', null, recent.slice(0, 12).map((row, index) => h('tr', { key: `${row.at}-${index}` },
                h('td', null, time(row.at)),
                h('td', null, row.model),
                h('td', { className: 'num' }, String(row.prompt)),
                h('td', { className: 'num' }, String(row.candidates)),
                h('td', { className: 'num' }, String(row.thoughts)),
                h('td', { className: 'num' }, String(row.total))))))),

        h('p', { className: 'small muted', style: { marginTop: 12 } }, t.usageHint),
        h('p', { className: 'small', style: { marginTop: 6 } },
          h('a', { href: 'https://aistudio.google.com/usage', target: '_blank', rel: 'noreferrer' }, t.openUsage)));
    }

    function ModelSelection({ models, form, formState, onRefresh, refreshing, bundled, discovered, onProbe, probe, onDiagnose, canDiagnose, diagnosing }) {
      const [query, setQuery] = React.useState('');
      const [saving, setSaving] = React.useState(false);
      const [message, setMessage] = React.useState(null);
      const [error, setError] = React.useState(null);
      const [pendingIds, setPendingIds] = React.useState(undefined);
      const pending = React.useRef(false);
      const alive = React.useRef(true);
      React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
      const savedIds = formState.value?.selectedModelIds ?? null;
      const ids = pendingIds === undefined ? savedIds : pendingIds;
      const selected = ids === null ? null : new Set(ids);
      const count = (models ?? []).filter(model => selected === null || selected.has(model.id)).length;
      const needle = query.trim().toLowerCase();
      const matches = (models ?? []).filter(model => (model.name + ' ' + model.id).toLowerCase().includes(needle));
      const locked = saving || !form || !formState.writable || !(models ?? []).length;
      const allIds = () => (models ?? []).map(model => model.id);

      async function save(next) {
        if (pending.current) return;
        pending.current = true;
        setPendingIds(next);
        setSaving(true); setError(null); setMessage(null);
        try {
          if (!await form.set('selectedModelIds', next)) throw Error('settings write failed');
          if (alive.current) setMessage(t.selectionSaved);
        } catch {
          if (alive.current) setError(t.selectionFailed);
        } finally {
          pending.current = false;
          if (alive.current) { setPendingIds(undefined); setSaving(false); }
        }
      }
      function toggle(id, checked) {
        const next = new Set(ids ?? allIds());
        if (checked) next.add(id); else next.delete(id);
        save([...next]);
      }

      return h('div', { className: 'card', 'aria-busy': saving },
        h('div', { className: 'row' },
          h('h3', null, t.models),
          h('div', { className: 'row', style: { gap: 12 } },
            h('button', { className: 'text-button', disabled: !canDiagnose || diagnosing === true, onClick: onDiagnose },
              diagnosing === true ? t.diagnosing : t.diagnose),
            h('button', { className: 'text-button', disabled: saving || refreshing, onClick: onRefresh },
              refreshing ? t.refreshing : t.refreshModels))),
        h('p', { className: 'small muted', style: { marginTop: 8 } }, t.modelsSource(bundled ?? 0, discovered ?? 0)),
        h('p', { className: 'small muted' }, t.modelsCount(count, (models ?? []).length)),
        h('p', { className: 'small muted' }, ids === null ? t.modelsDefault : t.modelsCustom),
        h('div', { className: 'buttons' },
          h('button', { type: 'button', disabled: locked, onClick: () => save([...new Set([...(ids ?? []), ...allIds()])]) }, t.selectAll),
          h('button', { type: 'button', disabled: locked || count === 0, onClick: () => save([]) }, t.selectNone),
          h('button', { type: 'button', disabled: locked || ids === null, onClick: () => save(null) }, t.selectDefault)),
        h('input', {
          type: 'search', className: 'model-search', placeholder: t.search, 'aria-label': t.search,
          value: query, onChange: event => setQuery(event.target.value),
        }),
        h('div', { className: 'model-list', role: 'group', 'aria-label': t.models },
          matches.map(model => h('div', { className: 'model-option', key: model.id },
            h('label', { className: 'model-check' },
              h('input', {
                type: 'checkbox', checked: selected === null || selected.has(model.id), disabled: locked,
                onChange: event => toggle(model.id, event.target.checked),
              }),
              h('span', { className: 'model-label' },
                h('span', null, model.name),
                h('span', { className: 'small muted model-id' }, model.id))),
            h('button', {
              type: 'button', className: 'text-button small',
              disabled: probe?.loading === true && probe?.model === model.id,
              onClick: () => onProbe?.(model.id),
            }, probe?.loading === true && probe?.model === model.id ? t.testing : t.test))),
          !matches.length && h('p', { className: 'small muted' }, (models ?? []).length ? t.noMatch : t.noModels)),
        ids !== null && count === 0 && (models ?? []).length > 0 && h('p', { className: 'small muted' }, t.hiddenAll),
        !formState.writable && h('p', { className: 'small muted' }, t.notWritable),
        saving && h('p', { className: 'small muted', role: 'status' }, t.savingSelection),
        message && h('p', { className: 'small muted', role: 'status' }, message),
        error && h('p', { className: 'notice error', role: 'alert' }, error),
        probe && h('div', { className: 'probe', role: 'status' },
          h('div', { className: 'small' }, t.probeTitle + ' ' + probe.model),
          probe.loading && h('p', { className: 'small muted' }, t.probeRunning),
          probe.error && h('p', { className: 'small muted' }, probe.error),
          (probe.probes ?? []).map(row => h('div', { key: row.name },
            h('div', { className: 'small' },
              ({ minimal: t.probeMinimal, configured: t.probeConfigured, tools: t.probeTools, unsupported: t.probeUnsupported, verbatim: t.probeVerbatim, noTools: t.probeNoTools, noSystem: t.probeNoSystem, noGenerationConfig: t.probeNoConfig, toolsOnly: t.probeToolsOnly }[row.name] ?? row.name)
                + ' · HTTP ' + row.status + (row.ok ? ' ✓' : ' ✗')),
            h('pre', null, row.detail))),
          h('p', { className: 'small muted', style: { marginTop: 8 } }, t.probeHint)),
        h('p', { className: 'small muted', style: { marginTop: 10 } }, t.discoveredNote));
    }

    function GeminiPage({ rpc, form }) {
      const [state, setState] = React.useState(null);
      const [busy, setBusy] = React.useState('state');
      const [error, setError] = React.useState(null);
      const [notice, setNotice] = React.useState(null);
      const [draft, setDraft] = React.useState('');
      const [probe, setProbe] = React.useState(null);
      const [diagnosing, setDiagnosing] = React.useState(false);
      const formState = React.useSyncExternalStore(
        listener => (form ? form.subscribe(listener) : () => {}),
        () => (form ? form.getSnapshot() : EMPTY_FORM),
      );
      const enabled = formState.value?.enabled ?? state?.enabled ?? true;
      const alive = React.useRef(true);

      React.useEffect(() => {
        alive.current = true;
        return () => { alive.current = false; };
      }, []);

      async function call(method, payload, timeoutMs) {
        const result = await withTimeout(rpc(method, payload), timeoutMs);
        if (!result.ok) throw Object.assign(new Error(result.error.message), { code: result.error.code });
        return result.value;
      }
      function accept(value) {
        if (alive.current && value) setState(value);
      }
      async function sync() {
        const value = await call('state');
        accept(value);
        return value;
      }
      React.useEffect(() => {
        sync()
          .catch(() => { if (alive.current) setError(t.stateFailed); })
          .finally(() => { if (alive.current) setBusy(null); });
        const focus = () => { sync().catch(() => {}); };
        window.addEventListener('focus', focus);
        return () => window.removeEventListener('focus', focus);
      }, []);

      async function operation(method, payload, done) {
        setBusy(method); setError(null); setNotice(null);
        try {
          const value = await call(method, payload);
          if (!alive.current) return;
          accept(value);
          if (method === 'login') { setNotice(t.loginDone); setDraft(''); }
          if (method === 'logout') setNotice(t.logoutDone);
          if (method === 'verify') setNotice(t.verifyDone);
          if (method === 'refresh') setNotice(t.refreshDone);
          if (done) done(value);
        } catch (err) {
          if (alive.current) setError(err.code ? (t.errors[err.code] ?? err.message) : err.message ?? t.errors.GEMINI_OPERATION_FAILED);
        } finally {
          if (alive.current) setBusy(null);
        }
      }
      /** Probe one model from the list so a failing request can be attributed. */
      async function runProbe(modelId) {
        setProbe({ model: modelId, loading: true, probes: [] });
        try {
          const value = await call('selftest', { model: modelId }, 180000);
          if (alive.current) setProbe({ model: modelId, loading: false, probes: value?.probes ?? [] });
        } catch (err) {
          if (alive.current) {
            setProbe({
              model: modelId, loading: false, probes: [],
              error: err.code ? (t.errors[err.code] ?? err.message) : err.message,
            });
          }
        }
      }

      /** Replay the last real session request and bisect it against the API. */
      async function runDiagnose() {
        setDiagnosing(true);
        setProbe({ model: t.diagnose, loading: true, probes: [] });
        try {
          const value = await call('bisect', {}, 240000);
          if (alive.current) setProbe({ model: value?.model ?? t.diagnose, loading: false, probes: value?.results ?? [] });
        } catch (err) {
          if (alive.current) {
            setProbe({
              model: t.diagnose, loading: false, probes: [],
              error: err.code ? (t.errors[err.code] ?? err.message) : err.message,
            });
          }
        } finally {
          if (alive.current) setDiagnosing(false);
        }
      }

      async function toggle() {
        setBusy('toggle'); setError(null); setNotice(null);
        try {
          const target = !enabled;
          const accepted = await form?.set('enabled', target);
          if (!accepted) throw Error('settings write failed');
          accept(await sync());
        } catch {
          if (alive.current) setError(t.formBusy);
        } finally {
          if (alive.current) setBusy(null);
        }
      }

      const status = !state ? (busy === 'state' ? t.reading : t.unreadable)
        : !enabled ? t.disabled
          : state.credential ? t.connected : t.needKey;
      const locked = Boolean(busy);
      const credential = state?.credential ?? null;
      const models = state?.models?.available ?? [];
      const canEditKey = !credential || credential.writable;
      const placeholder = credential ? t.replacePlaceholder : t.keyPlaceholder;

      return h('div', { className: 'gemini-provider', 'aria-busy': locked },
        h('h2', null, t.title),
        h('p', { className: 'muted' }, t.subtitle),

        h('div', { className: 'card' },
          h('div', { className: 'row' },
            h('h3', null, t.account),
            h('span', { className: 'badge' + (enabled && credential ? '' : ' off'), role: 'status' }, h('span', { className: 'dot' }), status)),
          h('div', { className: 'keyline' },
            h('span', { className: 'key' }, credential ? credential.label : t.keyMissing),
            credential && h('span', { className: 'small muted' }, t.source + sourceLabel(credential.source)
              + (state?.verifiedAt ? ' · ' + t.lastVerified + when(state.verifiedAt) : ''))),
          canEditKey && h('div', { className: 'keyform' },
            h('input', {
              type: 'password', value: draft, placeholder, 'aria-label': t.keyLabel, autoComplete: 'off', spellCheck: false,
              onChange: event => setDraft(event.target.value),
              onKeyDown: event => { if (event.key === 'Enter' && draft.trim()) operation('login', { key: draft }); },
            }),
            h('button', {
              className: 'primary', disabled: busy === 'login' || !draft.trim(),
              onClick: () => operation('login', { key: draft }),
            }, busy === 'login' ? t.saving : t.saveKey)),
          !canEditKey && h('p', { className: 'small muted', style: { marginTop: 10 } }, t.readOnlyKey),
          state?.endpointError && h('p', { className: 'small muted' }, t.errors[state.endpointError] ?? state.endpointError),
          h('div', { className: 'buttons' },
            !state && h('button', {
              disabled: busy === 'state',
              onClick: async () => {
                setBusy('state'); setError(null);
                try { accept(await sync()); } catch { setError(t.stateFailed); } finally { setBusy(null); }
              },
            }, t.retryRead),
            credential && h('button', { disabled: locked, onClick: () => operation('verify') }, busy === 'verify' ? t.verifying : t.verify),
            credential && h('button', { disabled: locked || !credential.writable, onClick: () => operation('logout') }, busy === 'logout' ? t.removing : t.remove),
            h('button', { disabled: locked || !formState.writable, onClick: toggle }, busy === 'toggle' ? t.toggleBusy : enabled ? t.disable : t.enable)),
          h('p', { className: 'small muted', style: { marginTop: 12 } }, t.keyHint)),

        error && h('p', { className: 'notice error', role: 'alert' }, error),
        notice && h('p', { className: 'notice', role: 'status' }, notice),

        h(UsageCard, { usage: state?.usage }),
        h(ModelSelection, {
          models, form, formState,
          onRefresh: () => operation('refresh'),
          refreshing: busy === 'refresh',
          bundled: state?.models?.bundled, discovered: state?.models?.discovered,
          onProbe: runProbe, probe,
          onDiagnose: runDiagnose,
          canDiagnose: state?.debug?.captured === true,
          diagnosing,
        }),
        state?.discovery?.error && h('p', { className: 'notice error', role: 'alert' },
          t.discoveryFailed + (t.errors[state.discovery.error] ?? state.discovery.error)),
        h('p', { className: 'footer' }, t.route + (state?.baseUrl ?? '') + ' · ' + t.limit));
    }

    return {
      inject: ['slots', 'connection', 'configForms'],
      apply(ctx) {
        ctx.effect(() => {
          const style = document.createElement('style');
          style.dataset.plugin = 'dsh-gemini-provider';
          style.textContent = css;
          document.head.appendChild(style);
          return () => style.remove();
        });
        const inject = () => ({
          rpc: (method, payload) => ctx.connection.rpc.call('/api', 'gemini-provider/' + method, payload ?? {}),
          form: ctx.configForms.get('dsh-gemini-provider'),
        });
        // The settings section is the primary home. The Plugins tab is the same
        // page registered a second time so the connection stays reachable if a
        // deployment's settings navigation omits the section.
        for (const [slot, order] of [['settings.section', 27], ['settings.plugins.tab', 40]]) {
          ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, id: 'gemini', order, label: () => t.title, inject }, GeminiPage));
        }
      },
    };
  },
});
