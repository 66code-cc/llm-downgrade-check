# llm-downgrade-check

> **Language / 语言**：**English** | [简体中文](./README.zh-CN.md)

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/66code-cc/llm-downgrade-check/blob/main/notebooks/llm_downgrade_check_colab.ipynb)

Zero-dependency CLI to **measure** whether an OpenAI or Anthropic API relay is quietly swapping or downgrading your model — using **6 deterministic BIG-Bench Hard items + 2 shep reasoning/SVG tasks** at `temperature=0`, plus response `model` ID verification and side-by-side endpoint comparison.

> **Zero-install sandbox:** Click **Open In Colab** above to run `llm-downgrade-check` (including `--compare-url` A/B checks) directly inside a Google Colab sandbox without installing Node locally.

---

## Why This Exists

Developers using third-party LLM relays frequently debate *"did this relay quietly swap my Opus/Sonnet/GPT model for a cheaper one?"* — mostly based on vibes.

Instead of arguing by vibes, run deterministic checks at `temperature=0`, inspect the returned `model` identifier, and compare against a baseline endpoint.

---

## Quick Start

### 1. Test any OpenAI-compatible gateway

```bash
npx llm-downgrade-check \
  --base-url https://api.66code.cc/v1 \
  --api-key sk-your-key \
  --model gpt-6.3-astra
```

### 2. Test an Anthropic / Claude Code endpoint

```bash
npx llm-downgrade-check \
  --protocol anthropic \
  --base-url https://api.66code.cc \
  --api-key sk-your-key \
  --model claude-sonnet-5-5
```

### 3. Side-by-side comparison (Endpoint A vs Endpoint B)

```bash
npx llm-downgrade-check \
  --label "Baseline" --base-url https://api.openai.com/v1 --api-key sk-official --model gpt-5 \
  --compare-label "Relay" --compare-url https://your-relay.example/v1 --compare-key sk-relay --compare-model gpt-5
```

### 4. Save tokens or run the full 8-item suite

- `--suite fast` *(default)*: 7 concise reasoning/math/formal checks (`max_tokens=1024` each, skips the 4096-token SVG generation item).
- `--suite all`: All 8 items including `shep-animal` animated SVG generation.
- `--suite shep-candy,bbh-arith`: Run only specific question IDs (see `--list`).
- `--lang zh`: Render the Markdown table in Chinese.

---

## What It Checks (8 Deterministic Items)

| ID | Category | Source | Pass Criteria |
|---|---|---|---|
| `shep-candy` | Math | `shep · candy-pair-v3` | Exact JSON `{"answer": 21}` |
| `shep-animal` | Code / SVG | `shep · animal-bike-html-v2` | Animated SVG, ≥12 shapes, ≥2 wheels, dog |
| `bbh-logical-7` | Reasoning | `BIG-Bench Hard · logical_deduction` | `(B)` |
| `bbh-track-7` | Reasoning | `BIG-Bench Hard · tracking_shuffled_objects` | `(A)` |
| `bbh-lies` | Reasoning | `BIG-Bench Hard · web_of_lies` | `No` |
| `bbh-arith` | Math | `BIG-Bench Hard · multistep_arithmetic_two` | `38556` |
| `bbh-dyck` | Formal | `BIG-Bench Hard · dyck_languages` | `]` |
| `bbh-bool` | Formal | `BIG-Bench Hard · boolean_expressions` | `True` |

> **Honest caveat**: 8 items cannot *prove* a gateway never downgrades every request. Treat this as a fast smoke test + side-by-side comparison tool, not a statistical guarantee.

---

## Browser Runner

Prefer running individual checks in a UI with live streaming output? The exact same 8-question suite is built into [66code /intelligence](https://www.66code.cc/intelligence).

## Live Benchmarks & Troubleshooting Guides

- **Dedicated Downgrade Verification Guide (English)**: [66code.cc/en/compare/llm-downgrade-check.html](https://66code.cc/en/compare/llm-downgrade-check.html?utm_source=github&utm_medium=readme&utm_campaign=llm_downgrade_check) ([中文降智自测指南](https://66code.cc/compare/llm-downgrade-check.html))
- **Dec 2026 11-Model Blind Benchmark**: [GPT-6.3 Astra vs Claude Opus 5.5, Fable 5.2 & Grok 4.7](https://66code.cc/en/gpt-6-3-astra-vs-claude-opus-5-5.html?utm_source=github&utm_medium=readme&utm_campaign=llm_downgrade_check)
- **Gateway Comparison & Cost Audit**: [66code vs OpenRouter (2026)](https://66code.cc/en/vs-openrouter.html?utm_source=github&utm_medium=readme&utm_campaign=llm_downgrade_check) · [6 Hidden LLM API Cost Traps](https://66code.cc/en/compare/api-cost-traps.html?utm_source=github&utm_medium=readme&utm_campaign=llm_downgrade_check)
- **Troubleshooting**: [Fix Claude Code 404, 401 & 429 Errors](https://66code.cc/en/troubleshooting/claude-code-404-rate-limit-fix.html?utm_source=github&utm_medium=readme&utm_campaign=llm_downgrade_check) · [HTTP 401–524 Error Handbook](https://66code.cc/en/troubleshooting/api-error-codes.html?utm_source=github&utm_medium=readme&utm_campaign=llm_downgrade_check)

## Related 66code-cc Open-Source Projects

- [`66code-cc/66code-examples`](https://github.com/66code-cc/66code-examples) — Minimal cURL, Python (streaming), Node.js & image generation examples plus Claude Code / Codex / Cursor configs
- [`66code-cc/mcp-openai-image`](https://github.com/66code-cc/mcp-openai-image) — Zero-dep MCP server for image generation & masked editing inside Claude Code, Cursor, Cline & Cherry Studio
- [`66code-cc/ComfyUI-OpenAI-Image-Relay`](https://github.com/66code-cc/ComfyUI-OpenAI-Image-Relay) — Universal ComfyUI custom nodes for `/v1/images/generations` and masked `/v1/images/edits`

## Development & Tests

```bash
npm test
```

## License

MIT
