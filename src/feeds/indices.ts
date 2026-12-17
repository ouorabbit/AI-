import { createBoard, validText, type IndexSnapshot, type Model } from '../ranking.ts'
import { download, type Reader } from './download.ts'

const epochURL = 'https://raw.githubusercontent.com/liyupi/ai-model-world/main/data/models.json'
const arenaURL = 'https://raw.githubusercontent.com/hyfbba/ai-ranking-tracker/main/data/text-latest.json'

// Different sources spell one developer's name differently. Keep new, explicitly
// attributed providers visible, even before a custom logo or translation exists.
const companies = new Map(Object.entries({
  openai: 'OpenAI', google: 'Google', anthropic: 'Anthropic', alibaba: 'Alibaba', xai: 'xAI',
  deepseek: 'DeepSeek', meta: 'Meta', zai: 'Z.ai', zhipuai: 'Z.ai', mistral: 'Mistral AI',
  nvidia: 'NVIDIA', tencent: 'Tencent', amazon: 'Amazon', ibm: 'IBM', xiaomi: 'Xiaomi',
  moonshot: 'Moonshot AI', moonshotai: 'Moonshot AI', minimax: 'MiniMax', allenai: 'Ai2',
  microsoft: 'Microsoft', cohere: 'Cohere', stepfun: 'StepFun', baidu: 'Baidu',
  thinky: 'Thinking Machines', thinkingmachines: 'Thinking Machines', 'reka-ai': 'Reka AI',
  huggingface: 'Hugging Face', lmsys: 'LMSYS', 'zeroone-ai': '01.AI', nexusflow: 'Nexusflow',
  tsinghua: '清華大學', meituan: 'Meituan', upstage: 'Upstage', 'ant-group': 'Ant Group',
  'inception-ai': 'Inception AI', 'arcee-ai': 'Arcee AI', 'ai21-labs': 'AI21 Labs',
  databricks: 'Databricks', nousresearch: 'Nous Research', 'uc-berkeley': 'UC Berkeley',
  openchat: 'OpenChat', mosaicml: 'MosaicML', bytedance: 'ByteDance', reflection: 'Reflection AI',
  'prime-intellect': 'Prime Intellect', princeton: 'Princeton', internlm: 'InternLM',
  'allenai-uw': 'Ai2 / UW', snowflake: 'Snowflake', 'cognitive-computations': 'Cognitive Computations',
  tii: 'TII', uw: 'University of Washington', 'together-ai': 'Together AI', 'nomic-ai': 'Nomic AI',
  rwkv: 'RWKV', stanford: 'Stanford', openassistant: 'OpenAssistant', 'stability-ai': 'Stability AI',
}))

function verified(snapshot: IndexSnapshot) {
  createBoard(snapshot)
  return snapshot
}

const supplemental = {
  AIME: 'aime', GPQA: 'gpqa_diamond', ARC: 'arc_agi_2', SWE: 'swe_bench_verified',
} as const

export async function fromEpoch(read: Reader = download) {
  const data = JSON.parse(await read(epochURL))
  const source = data.sources?.['epoch.ai']
  if (source?.ok !== true || !Array.isArray(data.vendors) || !Array.isArray(data.models)) throw Error('Missing Epoch data')
  const revision = Date.parse(source.fetchedAt)
  const date = new Date(revision).toISOString().slice(0, 10).replaceAll('-', '')
  const vendors = new Map<string, string>()
  for (const v of data.vendors) if (validText(v.id) && validText(v.name)) vendors.set(v.id, v.name)
  const byName = new Map<string, Model>()
  for (const item of data.models) {
    if (item.benchmarks?.eci == null || item.provenance?.['benchmarks.eci'] !== 'epoch.ai') continue
    const { id, name, vendorId, benchmarks, provenance, openWeights } = item
    const company = companies.get(vendorId) ?? vendors.get(vendorId)
    if (!validText(company) || !validText(name) || !validText(id)) throw Error('Invalid Epoch model')
    const scores: Model['scores'] = { Overall: benchmarks.eci }
    for (const key of Object.keys(supplemental) as (keyof typeof supplemental)[]) {
      const field = supplemental[key]
      if (benchmarks[field] != null && provenance['benchmarks.' + field] === 'epoch.ai') scores[key] = benchmarks[field]
    }
    const model = { id, name, company, scores, open: openWeights ?? undefined }
    // Exclude duplicate aliases, preferring the canonical short ID without selecting for a higher ECI.
    const key = company + '/' + name.toLowerCase()
    const current = byName.get(key)
    if (!current || id.length < current.id.length) byName.set(key, model)
  }
  return verified({ kind: 'epoch', origin: 'mirror', date, revision, rows: [...byName.values()] })
}

function openWeights(license: string) {
  if (license === 'Proprietary') return false
  if (/^(?:Apache[- ]2\.0|(?:Modified )?MIT|CC-BY-|Llama|Gemma|Qwen|Qianwen|OpenMDW|NVIDIA Open|DeepSeek|Kimi |MiniMax Community|Jamba Open|Mistral Research|Falcon-180B|Yi License)/i.test(license)) return true
  return undefined
}

export async function fromArena(read: Reader = download) {
  const data = JSON.parse(await read(arenaURL))
  if (data.board !== 'text' || !Array.isArray(data.entries) || !/^\d{4}-\d{2}-\d{2}$/.test(data.resultDate)) {
    throw Error('Invalid Arena text release')
  }
  const date = data.resultDate.replaceAll('-', '')
  const rows: Model[] = []
  for (const item of data.entries) {
    const { vendor, name, score, license, battles, scoreLower, scoreUpper, effort } = item
    if (!validText(vendor) || !validText(name) || item.rank !== rows.length + 1) throw Error('Incomplete Arena ranking')
    rows.push({
      id: vendor + '/' + name, name, company: companies.get(vendor) ?? vendor, open: openWeights(license),
      scores: { Overall: score },
      arena: { battles, low: scoreLower, high: scoreUpper, license, effort: effort ?? undefined },
    })
  }
  return verified({ kind: 'arena', origin: 'mirror', date, revision: data.fetchedAt, rows })
}
