# dsh-gemini-provider

Harness 的 Google Gemini 官方模型接入插件。它自带一个设置页（设置 → **Google Gemini**），你在页面里粘贴 API Key、勾选模型，然后在会话的模型选择器里就能直接使用 Gemini。

## 安装（从 GitHub）

在 DSH 的 **插件 → 添加插件** 里直接填这个仓库地址：

```
github:xiaogan80/dsh-gemini-provider#main
```

或者用命令行/`plugin_manager` 的 `install_bundle` 指定同一个 spec。装好后：

1. 完全退出 DSH 再打开（客户端模块要重新加载）；
2. 设置 → **Google Gemini**（或 设置 → 插件 → Google Gemini）；
3. 粘贴 API Key → 保存并验证 → 刷新模型目录 → 勾选模型。

不用构建：仓库里是可直接运行的 ESM 源码，`dsh.bundle.patch` 会在 profile 里插入一个插件行。

### 本地开发

```bash
git clone https://github.com/xiaogan80/dsh-gemini-provider.git
cd dsh-gemini-provider
npm test          # 或逐个 node tests/smoke-*.mjs
```

然后在 DSH 插件页用“添加本地目录”指向这个目录即可。

- **模型路由**：`gemini`（显示名 `Google Gemini`），与 pi-ai 内置的 `google` 目录路由区分开，互不影响。
- **端点**：`https://generativelanguage.googleapis.com/v1beta`，直连官方 Generative Language API，没有中转。
- **协议**：pi-ai 的 `google-generative-ai`，因此沿用 pi-ai 模型目录里的名称、上下文长度、输出上限、思考等级、图片输入与价格元数据。
- **密钥**：只写进 Harness 凭据存储（凭据名 `GEMINI_API_KEY`），配置文件里不落明文；解析顺序是「插件配置里的 apiKey → 凭据存储 → 进程环境变量」。设置页与日志只会看到掩码。
- **模型发现**：内置目录来自 pi-ai 的构建快照；插件还会用当前 Key 读 `GET /models?pageSize=1000`，把目录之外的模型（例如新发布的 Gemini 4 变体）补进来。
- **两个入口**：同一页面同时注册在 设置 → **Google Gemini**，以及 设置 → 插件 → **Google Gemini** 标签页。

## 使用

1. 打开 设置 → **Google Gemini**（或 设置 → 插件 → Google Gemini）。
2. 页面顶部常驻密码输入框：粘贴在 [Google AI Studio](https://aistudio.google.com/apikey) 创建的 API Key（`AIza…`），点「保存并验证」。插件先探测 `GET /models?pageSize=1`，通过后才写入凭据存储。
3. 点「刷新模型目录」读取这个 Key 能调用的全部模型；勾选要在会话里显示的模型（默认全部）。
4. 在会话顶部的模型选择器里选 `Google Gemini` 下的模型即可。

## 设置页提供的操作

| 操作 | 行为 |
|---|---|
| 保存并验证 | 探测密钥 → 通过才保存到凭据存储 → 顺带刷新模型目录 |
| 验证连接 | 用已保存的密钥重新探测，并刷新模型目录 |
| 刷新模型目录 | `GET /models` 读取目录之外的模型；失败保留当前目录 |
| 移除 Key | 删除凭据存储里的记录 |
| 启用 / 停用此连接 | 写入 `enabled`；停用后请求直接以 `GEMINI_DISABLED` 失败 |
| 模型显示 | 写入 `selectedModelIds`：`null` 表示全部，数组表示只显示这些 id，`[]` 表示全部隐藏 |

## 请求整形（为什么必须做）

Gemini 的 `generateContent` 对两样东西很严格，而 DSH 的请求两者都会踩到：

1. **工具声明**：DSH 生成的 JSON Schema 带 `$schema`、`oneOf`、`const`、`examples`、`default`、`format` 等关键字（MCP 工具尤其多），Gemini 的 `parametersJsonSchema` 不支持，任何一个都会让整包请求以 `400 INVALID_ARGUMENT` 失败。插件在发送前把它们改写成 Gemini 支持的子集，并去掉 `strict`（否则会切到 VALIDATED 模式）。
   - **注意**：pi-ai 在分发前会把 `context.tools` 折叠进首条 system 消息的 `toolsAdded`，所以净化必须作用在 `toolsAdded` 上（`src/request-context.js`），只改 `context.tools` 不会生效。
2. **历史重放**：Gemini 3/4 要求把模型自己的 `thought`/`thoughtSignature` 原样回传；跨模型切换后旧工具调用没有签名，回放会 400。插件把「非本路由模型产生的工具调用」替换成文本说明，并丢弃对应的工具结果。

参考：官方 [function calling](https://aistudio.google.com/docs/function-calling) 与 [tool retrieval](https://aistudio.google.com/docs/tool-retrieval)（含 `missing thought_signature` 等错误说明）。单个请求的函数声明上限为 512。

## 目录外模型（自动发现）

`GET /models` 里出现、但内置目录没有的模型会被自动补进选择器，规则如下：

- **思考元数据沿用同代模板**：Gemini 3/4 按模型 id 走 `thinkingLevel` 协议；如果模型没有 `thinkingLevelMap`，pi-ai 会退化成发 `thinkingBudget: 0`，而 Gemini 3/4 会直接返回 `400 INVALID_ARGUMENT`。因此新模型必须继承同代模板的 `thinkingLevelMap`（没有同代模板时回退到第一个 gemini 模板）。
- **输出上限取保守值**：`min(接口的 outputTokenLimit, 32768)`。`maxOutputTokens` 超过模型上限会 400，取小值总是安全。
- **价格不猜**：目录外模型成本记 0，避免把未知价格当作真实计费展示。
- 已知模型完全保留内置元数据，不会被发现流程覆盖。

## 诊断最近请求

会话里出现 `400 INVALID_ARGUMENT` 时，页面模型卡片右上有「诊断最近请求」：

1. 先把模型切到 Gemini 并发一条消息（失败也会被 Host 捕获到真实请求体）；
2. 点「诊断最近请求」，Host 会把那次请求原样回放，然后逐项去掉 `tools` / `systemInstruction` / `generationConfig`，再把每个工具声明单独发一遍；
3. 哪个变体开始成功，就说明被去掉的那一项是问题所在；`tool:<名字>` 变体失败则精确到具体工具。

捕获只保留最近一次请求体，保存在 Host 内存里，不会写盘，也不会把对话内容回传给页面（页面只显示每次回放的 HTTP 状态与报错原文）。

## 用量面板说明

官方文档的结论（[Billing](https://aistudio.google.com/docs/billing) / [Pricing](https://aistudio.google.com/docs/pricing)）：

- **API Key 没有查询额度/账单的接口**。额度只能在 [AI Studio · Usage](https://aistudio.google.com/usage) 看，账单在 AI Studio Billing / Cloud Billing 报表里；
- 程序里能拿到的是**每次响应自带的 `usageMetadata`**（官方计费口径）：`promptTokenCount`、`candidatesTokenCount`、`thoughtsTokenCount`、`cachedContentTokenCount`、`toolUsePromptTokenCount`、`totalTokenCount`；
- `countTokens` 只是对输入做预估，不等于实际用量。

插件据此做本地明细账（`src/usage-ledger.js`）：

| 内容 | 说明 |
|---|---|
| 今日汇总 | 请求数、输入 tokens、输出 tokens（含思考）、合计 |
| 明细拆分 | 缓存命中、思考 tokens、工具声明 tokens |
| 按模型 | 每个模型的请求数与 token 合计 |
| 最近请求 | 时间 / 模型 / 输入 / 输出 / 思考 / 合计，可导出 CSV |
| 留存 | 按本地日期保留 7 天，写入 `~/.dsh/cache/dsh-gemini-provider/usage.json` |

统计只覆盖经由本插件的**会话流式请求**；设置页的「测试」和「诊断最近请求」属于调试流量，不计入。要接真实额度/花费，需要 OAuth + Cloud Monitoring / Billing API 或服务账号，属于另一套凭据。

## 插件配置项

```yaml
- id: dsh-gemini-provider
  name: dsh-gemini-provider
  config:
    enabled: true                 # 是否启用该连接
    apiKeyEnv: GEMINI_API_KEY     # 凭据名（凭据库或环境变量）
    baseUrl: https://generativelanguage.googleapis.com/v1beta
    selectedModelIds:             # null = 全部；数组 = 只显示这些
    apiKey:                       # 可选，直接写入密钥；建议改用凭据库
```

## 安装与验证

- 已通过 `plugin_manager install_bundle` 以 link 方式装入 desktop profile，`dsh.profile.bundles` 里已包含 `dsh-gemini-provider`，Host 行 `dsh-gemini-provider` 处于 `active`。
- 设置页是新客户端模块，安装后需要**重启** DSH（不是只刷新页面）才会加载新版本。
- 本地检查：

```powershell
cd plugins\dsh-gemini-provider
node tests/smoke-host.mjs                                        # 端点、掩码、探测错误码、凭据顺序
node tests/smoke-client.mjs "$PWD\src\client.js"                 # 客户端工厂与两个 slot 注册
node tests/smoke-catalog.mjs                                     # 模型发现合并、用量计数
# 真实请求体检查（不需要 API Key）：用本地假服务器接住 pi-ai 的请求
& $env:DSH_NODE_EXECUTABLE tests/integration-request.mjs
```

集成检查会断言目录外模型的请求体是 `maxOutputTokens: 32768` + `thinkingConfig.thinkingLevel: "LOW"`，而不是 Gemini 4 会拒绝的 `thinkingBudget: 0`。

## 设置页自检

模型列表每行右侧有「测试」：Host 用已保存的 Key 对该模型发两次真实请求 —— 一次只有 16 token 上限的裸请求，一次再加上本插件的参数（输出上限 + `thinkingLevel: LOW`）。据此可以把 400 分成三类：

| 结果 | 结论 |
|---|---|
| 最小请求就失败 | Key / 区域 / 该模型不可用 |
| 最小请求通过、加参数失败 | 我们的请求参数仍不被该模型接受 |
| 两个都通过、会话仍 400 | 历史消息里的旧工具调用缺少 Gemini 签名 —— 新建会话即可 |

## 已知限制

- 模型目录来自当前发行版内置的 pi-ai 目录（当前 23 个会话模型，含 `gemini-3.x`、`gemini-4-argon` 等），**不会**向 `GET /models` 拉取目录之外的模型；实时（live）与图片专用模型不在会话目录中。
- Gemini 只接受 `minimal` / `low` / `medium` / `high` 四档思考等级，选择其它等级会被服务端拒绝。
- 不支持 OAuth 登录，只支持 API Key（官方 Gemini API key 本身就是这种形态）。
- 插件不探测 `/models` 之外的能力；`baseUrl` 配错时页面会给出 `GEMINI_ENDPOINT_*` 提示，但不会回退到其它端点。
- 若本机无法直连 `generativelanguage.googleapis.com`，需要给 Harness 配置代理，否则会以 `GEMINI_UNREACHABLE` / `GEMINI_TIMEOUT` 失败。

