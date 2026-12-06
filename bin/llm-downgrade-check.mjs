#!/usr/bin/env node
import { BENCHMARK_QUESTIONS } from '../src/questions.mjs'
import {
  formatCompareMarkdown,
  formatMarkdownReport,
  runSuite,
  selectQuestions,
} from '../src/runner.mjs'

function parseArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (!token.startsWith('--')) continue
    const key = token.slice(2)
    const next = argv[i + 1]
    if (!next || next.startsWith('--')) {
      args[key] = true
    } else {
      args[key] = next
      i += 1
    }
  }
  return args
}

function printHelp() {
  console.log(`llm-downgrade-check — Test whether an OpenAI/Anthropic API relay is quietly downgrading your model.

Usage:
  npx llm-downgrade-check \\
    --base-url https://api.66code.cc/v1 \\
    --api-key sk-... \\
    --model claude-sonnet-5-5 \\
    [--protocol openai|anthropic] \\
    [--suite fast|all|shep-candy,bbh-arith] \\
    [--lang en|zh] \\
    [--json]

Side-by-side comparison mode (e.g. Official vs Relay):
  npx llm-downgrade-check \\
    --base-url https://api.anthropic.com --api-key sk-ant-... --protocol anthropic --model claude-sonnet-4-5 --label Official \\
    --compare-url https://api.66code.cc --compare-key sk-... --compare-protocol anthropic --compare-model claude-sonnet-5-5 --compare-label 66code

Options:
  --list              List all 8 benchmark question IDs and token budgets
  --suite <spec>      "fast" (default, 7 concise items, skips 4096-token SVG), "all" (8 items), or comma-separated IDs
  --protocol <type>   "openai" (default) or "anthropic"
  --lang <en|zh>      Markdown report language (default: en)
  --json              Output raw JSON instead of Markdown

Env fallbacks:
  OPENAI_BASE_URL / OPENAI_API_KEY / ANTHROPIC_BASE_URL / ANTHROPIC_AUTH_TOKEN
`)
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help || args.h) {
    printHelp()
    return
  }

  if (args.list) {
    console.log('Available benchmark questions:')
    for (const q of BENCHMARK_QUESTIONS) {
      console.log(`  - ${q.id.padEnd(14)} | max_tokens=${String(q.maxTokens).padEnd(4)} | ${q.titleEn} (${q.source})`)
    }
    return
  }

  const protocol = args.protocol === 'anthropic' ? 'anthropic' : 'openai'
  const baseUrl =
    args['base-url'] ||
    (protocol === 'anthropic' ? process.env.ANTHROPIC_BASE_URL : process.env.OPENAI_BASE_URL)
  const apiKey =
    args['api-key'] ||
    (protocol === 'anthropic'
      ? process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_API_KEY
      : process.env.OPENAI_API_KEY)
  const model = args.model

  if (!baseUrl || !apiKey || !model) {
    console.error('Error: --base-url, --api-key, and --model are required. Run with --help for examples.')
    process.exit(1)
  }

  const questions = selectQuestions(args.suite || 'fast')
  const totalBudget = questions.reduce((sum, q) => sum + q.maxTokens, 0)
  process.stderr.write(
    `Running ${questions.length} checks against ${baseUrl} (${model}, max output budget: ${totalBudget} tokens)...\n`
  )

  const logProgress = (prefix) => (entry, idx, total) => {
    const tag = entry.status === 'pass' ? 'PASS' : entry.status === 'error' ? 'ERR ' : 'FAIL'
    const ms = entry.latencyMs !== null ? `${entry.latencyMs}ms` : '-'
    process.stderr.write(`  [${prefix} ${idx}/${total}] ${tag} ${entry.id.padEnd(14)} (${ms})\n`)
  }

  const runA = await runSuite({
    label: args.label || 'Endpoint A',
    baseUrl,
    apiKey,
    model,
    protocol,
    questions,
    onProgress: logProgress(args.label || 'A'),
  })

  if (args['compare-url']) {
    const compareProtocol = args['compare-protocol'] || protocol
    const compareKey = args['compare-key'] || apiKey
    const compareModel = args['compare-model'] || model
    process.stderr.write(`\nComparing against ${args['compare-url']} (${compareModel})...\n`)
    const runB = await runSuite({
      label: args['compare-label'] || 'Endpoint B',
      baseUrl: args['compare-url'],
      apiKey: compareKey,
      model: compareModel,
      protocol: compareProtocol,
      questions,
      onProgress: logProgress(args['compare-label'] || 'B'),
    })

    if (args.json) {
      console.log(JSON.stringify({ a: runA, b: runB }, null, 2))
    } else {
      console.log(formatCompareMarkdown(runA, runB))
    }
    return
  }

  if (args.json) {
    console.log(JSON.stringify(runA, null, 2))
  } else {
    console.log(formatMarkdownReport(runA, args.lang === 'zh' ? 'zh' : 'en'))
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err))
  process.exit(1)
})
