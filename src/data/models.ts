const providers = new Map(Object.entries({
  OpenAI: 'ChatGPT',
  Anthropic: 'Claude',
  Google: '谷歌 Gemini',
  DeepSeek: '深度求索',
  'Z.ai': '智譜 智谱 Zhipu',
  xAI: 'Grok',
  'Mistral AI': 'Mistral',
  'Thinking Machines': 'Inkling',
  Amazon: '亞馬遜 AWS',
  NVIDIA: '輝達',
  Meta: '臉書 Facebook',
  Xiaomi: '小米',
  Tencent: '騰訊',
  Microsoft: '微軟',
  'Moonshot AI': '月之暗面 Kimi',
  MiniMax: '稀宇科技',
  Alibaba: '阿里巴巴 通義千問 通义千问',
}))
export type Company = string
export type ModelId = string

// LiveBench supplies raw IDs. Keep explicit versions and quantizations distinct.
const entries: [ModelId, string, Company, boolean?][] = [
  ['claude-fable-5.2', 'Claude Fable 5.2', 'Anthropic'],
  ['claude-haiku-5.5', 'Claude Haiku 5.5', 'Anthropic'],
  ['claude-opus-5.5', 'Claude Opus 5.5', 'Anthropic'],
  ['claude-sonnet-5.5', 'Claude Sonnet 5.5', 'Anthropic'],
  ['deepseek-v4.1-flash-1017', 'DeepSeek V4.1 Flash 1017', 'DeepSeek', true],
  ['deepseek-v4.1-flash-1214', 'DeepSeek V4.1 Flash 1214', 'DeepSeek', true],
  ['ergo-1.0', 'Ergo 1.0', 'Amazon', true],
  ['gemini-4-carbon', 'Gemini 4 Carbon', 'Google'],
  ['gemini-4-hydrogen', 'Gemini 4 Hydrogen', 'Google'],
  ['gemini-4-neon', 'Gemini 4 Neon', 'Google'],
  ['glm-5.3-flash', 'GLM-5.3 Flash', 'Z.ai', true],
  ['glm-5.4', 'GLM-5.4', 'Z.ai'],
  ['gpt-6-luna', 'GPT-6 Luna', 'OpenAI'],
  ['gpt-6.1-terra', 'GPT-6.1 Terra', 'OpenAI'],
  ['gpt-6.2-sol', 'GPT-6.2 Sol', 'OpenAI'],
  ['gpt-6.3-astra', 'GPT-6.3 Astra', 'OpenAI'],
  ['grok-4.7', 'Grok 4.7', 'xAI'],
  ['inkling-2-mini', 'Inkling 2 Mini', 'Thinking Machines', true],
  ['inkling-2-small', 'Inkling 2 Small', 'Thinking Machines', true],
  ['kimi-k3.1-pro', 'Kimi K3.1 Pro', 'Moonshot AI', true],
  ['mimo-v2.6-pro', 'MiMo V2.6 Pro', 'Xiaomi', true],
  ['minimax-m3.1-flash', 'MiniMax M3.1 Flash', 'MiniMax', true],
  ['minimax-m4', 'MiniMax M4', 'MiniMax'],
  ['mistral-large-4-0', 'Mistral Large 4', 'Mistral AI', true],
  ['muse-ember-1.1', 'Muse Ember 1.1', 'Meta'],
  ['muse-spark-1.3', 'Muse Spark 1.3', 'Meta'],
  ['muse-wonder-1.0', 'Muse Wonder 1.0', 'Meta'],
  ['nemotron-super-vl-3.5-nvfp4', 'Nemotron 3.5 Super VL (NVFP4)', 'NVIDIA', true],
  ['nemotron-super-vl-3.5', 'Nemotron 3.5 Super VL', 'NVIDIA', true],
  ['qwen4-35b-a3b', 'Qwen4-35B-A3B', 'Alibaba', true],
  ['qwen4-max', 'Qwen4-Max', 'Alibaba'],
  ['gpt-5.5-xhigh', 'GPT-5.5', 'OpenAI'],
  ['gpt-5.4-xhigh', 'GPT-5.4', 'OpenAI'],
  ['gpt-5.4-mini-xhigh', 'GPT-5.4 mini', 'OpenAI'],
  ['gpt-5.4-nano-xhigh', 'GPT-5.4 nano', 'OpenAI'],
  ['gpt-5.2-2025-12-11-high', 'GPT-5.2', 'OpenAI'],
  ['gpt-5.2-codex', 'GPT-5.2 Codex', 'OpenAI'],
  ['claude-fable-5-xhigh-effort', 'Claude Fable 5', 'Anthropic'],
  ['claude-opus-4-8-xhigh-effort', 'Claude Opus 4.8', 'Anthropic'],
  ['claude-opus-4-7-xhigh-effort', 'Claude Opus 4.7', 'Anthropic'],
  ['claude-opus-4-6-thinking-auto-high-effort', 'Claude Opus 4.6', 'Anthropic'],
  ['claude-opus-4-5-20251101-thinking-64k-high-effort', 'Claude Opus 4.5', 'Anthropic'],
  ['claude-sonnet-5-xhigh-effort', 'Claude Sonnet 5', 'Anthropic'],
  ['claude-sonnet-4-6-thinking-auto-medium-effort', 'Claude Sonnet 4.6', 'Anthropic'],
  ['gemini-3.1-pro-preview-high', 'Gemini 3.1 Pro', 'Google'],
  ['gemini-3.5-flash-high', 'Gemini 3.5 Flash', 'Google'],
  ['deepseek-v4-pro', 'DeepSeek V4 Pro', 'DeepSeek', true],
  ['deepseek-v4-flash', 'DeepSeek V4 Flash', 'DeepSeek', true],
  ['glm-5.2', 'GLM-5.2', 'Z.ai', true],
  ['grok-4.3', 'Grok 4.3', 'xAI'],
  ['grok-build-0.1', 'Grok Build 0.1', 'xAI'],
  ['kimi-k2.6-thinking', 'Kimi K2.6', 'Moonshot AI', true],
  ['kimi-k2.7-code', 'Kimi K2.7 Code', 'Moonshot AI', true],
  ['minimax-m3', 'MiniMax M3', 'MiniMax', true],
  ['qwen3.6-27b', 'Qwen3.6 27B', 'Alibaba', true],
  ['qwen3.6-plus', 'Qwen3.6 Plus', 'Alibaba'],
  ['qwen3.7-max', 'Qwen3.7 Max', 'Alibaba'],
]

const known = new Map(entries.map(([id, name, company, open = false]) => [id, { name, company, open }]))

// Identify future releases by a known product family, never by score or rank.
const families: [RegExp, Company][] = [
  [/^(?:gpt|chatgpt|o[1-9]|codex)/i, 'OpenAI'],
  [/^claude/i, 'Anthropic'],
  [/^(?:gemini|gemma)/i, 'Google'],
  [/^deepseek/i, 'DeepSeek'],
  [/^grok/i, 'xAI'],
  [/^kimi/i, 'Moonshot AI'],
  [/^qwen/i, 'Alibaba'],
  [/^minimax/i, 'MiniMax'],
  [/^(?:glm|chatglm)/i, 'Z.ai'],
  [/^(?:llama|meta-llama|muse-)/i, 'Meta'],
  [/^(?:mistral|mixtral|devstral|magistral)/i, 'Mistral AI'],
  [/^(?:nova|ergo)\b/i, 'Amazon'],
  [/^inkling/i, 'Thinking Machines'],
  [/^command-/i, 'Cohere'],
  [/^(?:nemotron|nvidia)/i, 'NVIDIA'],
  [/^mimo/i, 'Xiaomi'],
  [/^ernie/i, 'Baidu'],
  [/^hunyuan/i, 'Tencent'],
  [/^seed-/i, 'ByteDance'],
  [/^ling-/i, 'Ant Group'],
]

export function describe(id: string, organization?: string) {
  const meta = known.get(id)
  const raw = id.replace(/^(?:openai|anthropic|google|xai|alibaba|moonshotai|z-ai)[/:]/i, '')
  const family = families.find(([pattern]) => pattern.test(raw))?.[1]
  const company = meta?.company ?? organization ?? family
  if (!company || typeof company !== 'string' || !company.trim()) return null
  const effort = raw.match(/\b(low|medium|high|xhigh|max)\b/i)?.[1].toLowerCase()
  const priority = ['low', 'medium', 'high', 'xhigh', 'max'].indexOf(effort ?? '')
  const name = meta?.name ?? raw
    .replace(/ *\((?:thinking[ -])?(?:low|medium|high|xhigh|max)(?:[ -]effort)?\)$/i, '')
    .replace(/[- ](?:thinking|xhigh|high|medium|low)(?:[- ](?:effort|auto|thinking|xhigh|high|low|medium|max|\d+k))*$/i, '')
    .replace(/-20\d\d(?:-?\d\d){2}$/, '')
    .replace(/(\d)-(\d)\b/g, '$1.$2')
    .replace(/[-_]/g, ' ')
    .replace(/^(gpt|glm) *(?=\d)/i, (_, family: string) => family.toUpperCase() + '-')
    .replace(/\b[a-z]/g, char => char.toUpperCase())
    .replace(/^Deepseek/i, 'DeepSeek').replace(/^Minimax/i, 'MiniMax')
  return { id, name, company, open: meta?.open, priority }
}

function normalize(input: string) {
  return input.normalize('NFKC').toLowerCase().replace(/[.\s_-]/g, '')
}
export function matches(model: { name: string; id: string; company: Company }, query: string) {
  const terms = [model.name, model.company, model.id, providers.get(model.company) ?? ''].map(normalize)
  return query.trim().split(/\s+/).every(word => terms.some(term => term.includes(normalize(word))))
}
