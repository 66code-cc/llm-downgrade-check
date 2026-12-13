# llm-downgrade-check（LLM 中转站降智/偷换命令行自测工具）

> **语言 / Language**：[English](./README.md) | **简体中文**

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/66code-cc/llm-downgrade-check/blob/main/notebooks/llm_downgrade_check_colab.ipynb)

零依赖命令行工具，用于**量化验证**任意 OpenAI 兼容或 Anthropic 原生 API 中转站是否存在静默降智或模型偷换——采用 **6 道 BIG-Bench Hard + 2 道 shep 确定性真题**（固定 `temperature=0`），同步核验接口返回的真实 `model` 字段，支持双站点并排 `--compare-url` 对比并生成可直接发帖的中文 Markdown 评测表。

> **免本地装 Node · 一键云端沙箱跑分**：点击上方 **Open In Colab** 即可直接在 Google Colab 沙箱里跑单站或双站 `--compare-url` 并排防降智检测并导出 Markdown 报告。

---

## 为什么需要它？

用第三方中转站时，大家经常凭体感争论“这家有没有偷偷把 Opus / Sonnet / GPT 换成便宜小模型”。与其靠猜，不如用固定 `temperature=0` 的公开真题直接跑一遍，把回答正确率、返回 `model` 标识、延迟与官方或基线端点并排比对。

---

## 快速上手

### 1. 测试任意 OpenAI 兼容网关

```bash
npx llm-downgrade-check \
  --base-url https://api.66code.cc/v1 \
  --api-key sk-your-key \
  --model gpt-6.3-astra \
  --lang zh
```

### 2. 测试 Anthropic / Claude Code 协议接口

```bash
npx llm-downgrade-check \
  --protocol anthropic \
  --base-url https://api.66code.cc \
  --api-key sk-your-key \
  --model claude-fable-5-2 \
  --lang zh
```

### 3. 双站并排对比（基线端点 vs 待测中转）

```bash
npx llm-downgrade-check \
  --label "基线" --base-url https://api.openai.com/v1 --api-key sk-official --model gpt-6.3-astra \
  --compare-label "待测站" --compare-url https://your-relay.example/v1 --compare-key sk-relay --compare-model gpt-6.3-astra \
  --lang zh
```

### 4. 常用参数

- `--suite fast`（默认）：跑 7 道精简推理/数学/形式逻辑题（每题 `max_tokens=1024`，跳过 4096 Token 的动画 SVG 题以省额度）。
- `--suite all`：跑完整 8 题（含 `shep-animal` 动画 SVG 代码生成题）。
- `--suite shep-candy,bbh-arith`：只跑指定题号（可用 `--list` 查看全部题目）。
- `--lang zh`：以简体中文输出对比表格。

---

## 8 道确定性检测题

| 题号 | 维度 | 来源 | 判定标准 |
|---|---|---|---|
| `shep-candy` | 数学推理 | `shep · candy-pair-v3` | 精确 JSON `{"answer": 21}` |
| `shep-animal` | 代码 / SVG | `shep · animal-bike-html-v2` | 动画 SVG、≥12 图形元素、≥2 车轮、狗元素 |
| `bbh-logical-7` | 逻辑推断 | `BIG-Bench Hard · logical_deduction` | `(B)` |
| `bbh-track-7` | 状态追踪 | `BIG-Bench Hard · tracking_shuffled_objects` | `(A)` |
| `bbh-lies` | 真假推演 | `BIG-Bench Hard · web_of_lies` | `No` |
| `bbh-arith` | 多步算术 | `BIG-Bench Hard · multistep_arithmetic_two` | `38556` |
| `bbh-dyck` | 括号匹配 | `BIG-Bench Hard · dyck_languages` | `]` |
| `bbh-bool` | 布尔求值 | `BIG-Bench Hard · boolean_expressions` | `True` |

> **严谨声明**：8 道题不能从统计学上“100% 证明”任何网关永不降智，请将其作为快速冒烟测试与双站并排对照工具使用。

---

## 浏览器在线版

如果不想装本地 Node，也可以直接在浏览器使用同一套 8 题流式自测页面：[66code /intelligence](https://www.66code.cc/intelligence)。

## 66code-cc 相关开源项目

- [`66code-cc/66code-examples`](https://github.com/66code-cc/66code-examples/blob/main/README.zh-CN.md) — GPT-6.3 Astra / Claude Fable 5.2 / 生图零依赖示例代码与客户端配置手册
- [`66code-cc/mcp-openai-image`](https://github.com/66code-cc/mcp-openai-image/blob/main/README.zh-CN.md) — Claude Code / Cursor / Cline / Cherry Studio 零依赖 MCP 生图改图服务
- [`66code-cc/ComfyUI-OpenAI-Image-Relay`](https://github.com/66code-cc/ComfyUI-OpenAI-Image-Relay/blob/main/README.zh-CN.md) — 通用 ComfyUI OpenAI 兼容生图与蒙版改图节点

## 本地测试与开源协议

```bash
npm test
```

MIT License
