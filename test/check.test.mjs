import test from 'node:test'
import assert from 'node:assert/strict'
import {
  judgeSvg,
  pickBool,
  pickBrackets,
  pickJsonNumber,
  pickNumber,
  pickOption,
  pickYesNo,
} from '../src/judges.mjs'
import { BENCHMARK_QUESTIONS } from '../src/questions.mjs'
import {
  buildEndpointUrl,
  formatCompareMarkdown,
  formatMarkdownReport,
  runSuite,
  selectQuestions,
} from '../src/runner.mjs'

test('deterministic judges match all expected answers and reject wrong ones', () => {
  assert.equal(pickJsonNumber('```json\n{"answer": 21}\n```', 21), true)
  assert.equal(pickJsonNumber('{"answer": 20}', 21), false)
  assert.equal(pickOption('(B)', 'B'), true)
  assert.equal(pickOption('Final answer: (A)', 'B'), false)
  assert.equal(pickYesNo('No', 'No'), true)
  assert.equal(pickYesNo('Yes', 'No'), false)
  assert.equal(pickNumber('38,556', 38556), true)
  assert.equal(pickBrackets(']', ']'), true)
  assert.equal(pickBrackets('I think the bracket is ] because of stack depth', ']'), false)
  assert.equal(pickBool('True', 'True'), true)

  const validSvg =
    '<!doctype html><html><body><!-- dog --><svg viewBox="0 0 200 200"><style>@keyframes spin{to{transform:rotate(360deg)}}</style>' +
    '<circle cx="40" cy="140" r="20"/><circle cx="140" cy="140" r="20"/>' +
    '<path d="M0 0"/>'.repeat(12) +
    ' '.repeat(600) +
    '</svg></body></html>'
  assert.equal(judgeSvg(validSvg), true)
  assert.equal(judgeSvg('<svg></svg>'), false)
})

test('buildEndpointUrl resolves OpenAI and Anthropic paths cleanly', () => {
  assert.equal(buildEndpointUrl('https://api.66code.cc', 'openai'), 'https://api.66code.cc/v1/chat/completions')
  assert.equal(buildEndpointUrl('https://api.66code.cc/v1/', 'openai'), 'https://api.66code.cc/v1/chat/completions')
  assert.equal(buildEndpointUrl('https://api.66code.cc', 'anthropic'), 'https://api.66code.cc/v1/messages')
  assert.equal(buildEndpointUrl('https://api.66code.cc/v1', 'anthropic'), 'https://api.66code.cc/v1/messages')
})

test('runSuite executes OpenAI and Anthropic mocks and builds comparison Markdown', async () => {
  const mockAnswers = new Map([
    ['shep-candy', '{"answer": 21}'],
    ['bbh-logical-7', '(B)'],
    ['bbh-track-7', '(A)'],
    ['bbh-lies', 'No'],
    ['bbh-arith', '38556'],
    ['bbh-dyck', ']'],
    ['bbh-bool', 'True'],
  ])

  const questions = selectQuestions('fast')
  assert.equal(questions.length, 7)

  const matchAnswer = (prompt) => {
    for (const q of BENCHMARK_QUESTIONS) {
      if (q.prompt === prompt) return mockAnswers.get(q.id) || ''
    }
    return ''
  }

  const openaiFetch = async (_url, init) => {
    const body = JSON.parse(init.body)
    const content = matchAnswer(body.messages[0].content)
    return new Response(
      JSON.stringify({
        model: 'gpt-6.1-sol-verified',
        choices: [{ message: { content } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  }

  const anthropicFetch = async (_url, init) => {
    const body = JSON.parse(init.body)
    const content = matchAnswer(body.messages[0].content)
    return new Response(
      JSON.stringify({
        model: 'claude-sonnet-5-5-verified',
        content: [{ type: 'text', text: content === ']' ? 'Wrong explanation' : content }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  }

  const runA = await runSuite({
    label: 'OpenAI-Mock',
    baseUrl: 'https://api.66code.cc/v1',
    apiKey: 'sk-a',
    model: 'gpt-6.1-sol',
    protocol: 'openai',
    questions,
    fetchImpl: openaiFetch,
  })
  assert.equal(runA.passedCount, 7)
  assert.deepEqual(runA.returnedModels, ['gpt-6.1-sol-verified'])

  const runB = await runSuite({
    label: 'Anthropic-Mock',
    baseUrl: 'https://api.66code.cc',
    apiKey: 'sk-b',
    model: 'claude-sonnet-5-5',
    protocol: 'anthropic',
    questions,
    fetchImpl: anthropicFetch,
  })
  assert.equal(runB.passedCount, 6)

  const md = formatMarkdownReport(runA, 'zh')
  assert.ok(md.includes('7 / 7'))
  assert.ok(md.includes('https://www.66code.cc/intelligence'))

  const cmp = formatCompareMarkdown(runA, runB)
  assert.ok(cmp.includes('OpenAI-Mock'))
  assert.ok(cmp.includes('Anthropic-Mock'))
})
