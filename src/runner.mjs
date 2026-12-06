import { BENCHMARK_QUESTIONS, DEFAULT_MAX_TOKENS, DEFAULT_TIMEOUT_MS } from './questions.mjs'

export const DEFAULT_USER_AGENT = 'llm-downgrade-check/0.1.0 (Node.js)'

export function selectQuestions(spec = 'fast') {
  if (!spec || spec === 'all') return [...BENCHMARK_QUESTIONS]
  if (spec === 'fast') {
    // 7 deterministic reasoning/math/formal items (excludes 4096-token SVG to save tokens)
    return BENCHMARK_QUESTIONS.filter((q) => q.id !== 'shep-animal')
  }
  const wanted = new Set(
    String(spec)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  )
  const selected = BENCHMARK_QUESTIONS.filter((q) => wanted.has(q.id))
  if (selected.length === 0) {
    throw new Error(
      `No matching questions for "${spec}". Valid IDs: ${BENCHMARK_QUESTIONS.map((q) => q.id).join(', ')}, fast, all`
    )
  }
  return selected
}

export function buildEndpointUrl(baseUrl, protocol) {
  const cleaned = String(baseUrl || '').trim().replace(/\/+$/, '')
  if (protocol === 'anthropic') {
    if (cleaned.endsWith('/v1/messages')) return cleaned
    if (cleaned.endsWith('/v1')) return `${cleaned}/messages`
    return `${cleaned}/v1/messages`
  }
  if (cleaned.endsWith('/chat/completions')) return cleaned
  if (cleaned.endsWith('/v1')) return `${cleaned}/chat/completions`
  return `${cleaned}/v1/chat/completions`
}

export async function callModelOnce({
  baseUrl,
  apiKey,
  model,
  protocol = 'openai',
  prompt,
  maxTokens = DEFAULT_MAX_TOKENS,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  temperature = 0,
  fetchImpl = globalThis.fetch,
}) {
  const url = buildEndpointUrl(baseUrl, protocol)
  const startedAt = Date.now()

  if (protocol === 'anthropic') {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        'user-agent': DEFAULT_USER_AGENT,
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    const latencyMs = Date.now() - startedAt
    if (!res.ok) {
      const errText = (await res.text()).slice(0, 300)
      throw new Error(`HTTP ${res.status}: ${errText}`)
    }
    const json = await res.json()
    const blocks = Array.isArray(json.content) ? json.content : []
    const text = blocks
      .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text)
      .join('\n')
    return {
      text,
      returnedModel: typeof json.model === 'string' ? json.model : '',
      latencyMs,
      usage: json.usage || null,
    }
  }

  const res = await fetchImpl(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'User-Agent': DEFAULT_USER_AGENT,
    },
    body: JSON.stringify({
      model,
      temperature,
      max_tokens: maxTokens,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  })
  const latencyMs = Date.now() - startedAt
  if (!res.ok) {
    const errText = (await res.text()).slice(0, 300)
    throw new Error(`HTTP ${res.status}: ${errText}`)
  }
  const json = await res.json()
  const message = json?.choices?.[0]?.message || {}
  const text = typeof message.content === 'string' ? message.content : ''
  return {
    text,
    returnedModel: typeof json.model === 'string' ? json.model : '',
    latencyMs,
    usage: json.usage || null,
  }
}

export async function runSuite({
  label,
  baseUrl,
  apiKey,
  model,
  protocol = 'openai',
  questions = BENCHMARK_QUESTIONS,
  temperature = 0,
  fetchImpl = globalThis.fetch,
  onProgress,
}) {
  const results = []
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i]
    try {
      const out = await callModelOnce({
        baseUrl,
        apiKey,
        model,
        protocol,
        prompt: q.prompt,
        maxTokens: q.maxTokens ?? DEFAULT_MAX_TOKENS,
        timeoutMs: q.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        temperature,
        fetchImpl,
      })
      const passed = Boolean(q.judge(out.text))
      const entry = {
        id: q.id,
        title: q.title,
        titleEn: q.titleEn,
        source: q.source,
        passed,
        status: passed ? 'pass' : 'fail',
        latencyMs: out.latencyMs,
        returnedModel: out.returnedModel,
        chars: out.text.length,
        preview: out.text.replace(/\s+/g, ' ').slice(0, 80),
        error: '',
      }
      results.push(entry)
      if (onProgress) onProgress(entry, i + 1, questions.length)
    } catch (error) {
      const entry = {
        id: q.id,
        title: q.title,
        titleEn: q.titleEn,
        source: q.source,
        passed: false,
        status: 'error',
        latencyMs: null,
        returnedModel: '',
        chars: 0,
        preview: '',
        error: error instanceof Error ? error.message : String(error),
      }
      results.push(entry)
      if (onProgress) onProgress(entry, i + 1, questions.length)
    }
  }

  const passedCount = results.filter((r) => r.passed).length
  const latencies = results.map((r) => r.latencyMs).filter((n) => typeof n === 'number')
  const avgLatencyMs =
    latencies.length > 0 ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0
  const returnedModels = Array.from(new Set(results.map((r) => r.returnedModel).filter(Boolean)))

  return {
    label: label || baseUrl,
    baseUrl,
    protocol,
    requestedModel: model,
    returnedModels,
    passedCount,
    totalCount: results.length,
    avgLatencyMs,
    generatedAt: new Date().toISOString(),
    results,
  }
}

export function formatMarkdownReport(run, locale = 'en') {
  const isZh = locale === 'zh'
  const returned = run.returnedModels.length > 0 ? run.returnedModels.join(', ') : '(not reported)'
  const lines = isZh
    ? [
        `# LLM 降智自测报告 — ${run.requestedModel}`,
        '',
        `- **时间**：${run.generatedAt}`,
        `- **网关**：\`${run.baseUrl}\` (${run.protocol})`,
        `- **请求模型**：\`${run.requestedModel}\` | **响应返回模型**：\`${returned}\``,
        `- **得分**：**${run.passedCount} / ${run.totalCount}** | **平均耗时**：${run.avgLatencyMs} ms`,
        '',
        '| # | 题目 | 来源 | 结果 | 耗时 | 返回片段 |',
        '|---|---|---|---|---|---|',
      ]
    : [
        `# LLM Fidelity Check Report — ${run.requestedModel}`,
        '',
        `- **Time**: ${run.generatedAt}`,
        `- **Endpoint**: \`${run.baseUrl}\` (${run.protocol})`,
        `- **Requested Model**: \`${run.requestedModel}\` | **Returned Model**: \`${returned}\``,
        `- **Score**: **${run.passedCount} / ${run.totalCount}** | **Avg Latency**: ${run.avgLatencyMs} ms`,
        '',
        '| # | Question | Source | Result | Latency | Snippet |',
        '|---|---|---|---|---|---|',
      ]

  run.results.forEach((r, idx) => {
    const title = isZh ? r.title : r.titleEn
    const badge = r.status === 'pass' ? 'PASS' : r.status === 'error' ? 'ERROR' : 'FAIL'
    const latency = r.latencyMs !== null ? `${r.latencyMs}ms` : '-'
    const snippet = (r.error || r.preview || '-').replace(/\|/g, '\\|')
    lines.push(`| ${idx + 1} | ${title} | ${r.source} | ${badge} | ${latency} | \`${snippet}\` |`)
  })

  lines.push('')
  lines.push(
    isZh
      ? '> 题库基于 6 道 BIG-Bench Hard + 2 道 shep 公开真题。免安装网页自测版：https://www.66code.cc/intelligence'
      : '> Suite: 6 BIG-Bench Hard + 2 shep deterministic checks. Browser runner: https://www.66code.cc/intelligence'
  )
  return lines.join('\n')
}

export function formatCompareMarkdown(runA, runB) {
  const byIdB = new Map(runB.results.map((r) => [r.id, r]))
  const lines = [
    `# Side-by-Side Relay Comparison — ${runA.requestedModel} vs ${runB.requestedModel}`,
    '',
    `- **A (${runA.label})**: \`${runA.baseUrl}\` — **${runA.passedCount}/${runA.totalCount}** (avg ${runA.avgLatencyMs}ms, returned: \`${runA.returnedModels.join(', ') || '-'}\`)`,
    `- **B (${runB.label})**: \`${runB.baseUrl}\` — **${runB.passedCount}/${runB.totalCount}** (avg ${runB.avgLatencyMs}ms, returned: \`${runB.returnedModels.join(', ') || '-'}\`)`,
    '',
    '| Question | A Result | A Latency | B Result | B Latency |',
    '|---|---|---|---|---|',
  ]

  for (const a of runA.results) {
    const b = byIdB.get(a.id)
    lines.push(
      `| ${a.titleEn} | ${a.status.toUpperCase()} | ${a.latencyMs ?? '-'}ms | ${b ? b.status.toUpperCase() : '-'} | ${b?.latencyMs ?? '-'}ms |`
    )
  }

  lines.push('')
  lines.push('> Generated by `llm-downgrade-check` — browser runner: https://www.66code.cc/intelligence')
  return lines.join('\n')
}
