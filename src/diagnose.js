/**
 * Turn one failing provider request into an answer instead of a guess.
 *
 * The captured body is replayed with one part removed at a time; whichever
 * variant starts succeeding names the offending part. If the request only
 * fails while tools are present, each declaration is then replayed alone, so a
 * single bad MCP schema is identified by name.
 */

/**
 * Replace a streaming endpoint with the non-streaming twin, so an error body
 * comes back as plain JSON instead of an SSE error event.
 */
function generateUrl(baseUrl, modelId) {
  return `${baseUrl}/models/${encodeURIComponent(modelId)}:generateContent`;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

/**
 * @param {object} options
 * @param {string} options.baseUrl - normalized API root.
 * @param {string} options.apiKey - resolved key.
 * @param {string} options.modelId - model the captured request used.
 * @param {unknown} options.body - the captured request body.
 * @returns {Promise<{model: string, bytes: number, results: object[]}>}
 */
export async function bisectRequest({ baseUrl, apiKey, modelId, body, timeoutMs = 30000, fetchImpl = fetch }) {
  const url = generateUrl(baseUrl, modelId);
  const results = [];
  const send = async (name, payload) => {
    try {
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: { 'x-goog-api-key': apiKey, 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const text = await response.text();
      const result = { name, status: response.status, ok: response.ok, detail: text.slice(0, response.ok ? 160 : 500) };
      results.push(result);
      return result;
    } catch (error) {
      const timeout = error?.name === 'TimeoutError' || error?.name === 'AbortError';
      const result = { name, status: 0, ok: false, detail: timeout ? '30 秒内没有响应' : (error?.message ?? String(error)) };
      results.push(result);
      return result;
    }
  };

  const original = clone(body);
  const verbatim = await send('verbatim', original);
  if (verbatim.ok) {
    // The captured body works today: the failure was transient or history-related.
    return { model: modelId, bytes: JSON.stringify(body).length, results };
  }

  const withoutTools = clone(original);
  delete withoutTools.tools;
  delete withoutTools.toolConfig;
  const noTools = await send('noTools', withoutTools);

  const withoutSystem = clone(original);
  delete withoutSystem.systemInstruction;
  await send('noSystem', withoutSystem);

  const withoutConfig = clone(original);
  delete withoutConfig.generationConfig;
  await send('noGenerationConfig', withoutConfig);

  // Only tools can be the culprit when removing them fixes the request.
  if (noTools.ok && Array.isArray(original.tools) && original.tools.length > 0) {
    const declarations = (original.tools[0]?.functionDeclarations ?? []).filter(entry => entry && typeof entry.name === 'string');
    const withTools = subset => ({
      contents: [{ role: 'user', parts: [{ text: 'ping' }] }],
      tools: [{ functionDeclarations: subset }],
      generationConfig: { maxOutputTokens: 32 },
    });
    const toolsOnly = await send('toolsOnly', withTools(declarations));
    if (!toolsOnly.ok && declarations.length > 0) {
      // Binary search: log2(n) requests find the declaration that breaks the
      // request, which beats replaying every tool one by one.
      let candidates = declarations;
      for (let depth = 0; depth < 8 && candidates.length > 1; depth += 1) {
        const half = Math.ceil(candidates.length / 2);
        const left = candidates.slice(0, half);
        const right = candidates.slice(half);
        const leftResult = await send(`half:${left.length}`, withTools(left));
        if (!leftResult.ok) { candidates = left; continue; }
        const rightResult = await send(`half:${right.length}`, withTools(right));
        if (!rightResult.ok) { candidates = right; continue; }
        // Each half passes alone while the full set does not: a count or
        // size limit rather than one bad declaration.
        results.push({
          name: 'countOrSize',
          status: 0,
          ok: false,
          detail: `${declarations.length} 个工具一起时失败，但任意半区都能通过：更像声明数量或请求体大小上限，而不是单个 schema。`,
        });
        candidates = [];
        break;
      }
      if (candidates.length === 1) {
        await send(`tool:${candidates[0].name}`, withTools(candidates));
      }
    }
  }

  return { model: modelId, bytes: JSON.stringify(body).length, results };
}
