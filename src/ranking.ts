import { describe, matches, type Company, type ModelId } from './data/models.ts'
import { dataLink, isBoard, sources, type BoardKey } from './boards.ts'
export { matches, type Company, type ModelId }

export const liveMetrics = {
  Reasoning: '邏輯推理',
  Coding: '程式設計',
  'Long Agentic': '長程任務',
  'Data Analysis': '資料分析',
  Browser: '網頁操作',
  Research: '研究能力',
  Design: '設計能力',
  Mathematics: '數學能力',
  Language: '語言理解',
  'Agentic Coding': '代理編程',
  IF: '指令遵循',
}
export const epochMetrics = {
  AIME: 'AIME',
  GPQA: 'GPQA',
  ARC: 'ARC-AGI-2',
  SWE: 'SWE-bench',
}
export const metrics = { Overall: '綜合評分', ...liveMetrics, ...epochMetrics }
export type Metric = keyof typeof metrics
export type Skill = Exclude<Metric, 'Overall'>
export type LiveSkill = keyof typeof liveMetrics
export const allSkills = Object.keys(liveMetrics) as LiveSkill[]
export const epochSkills = Object.keys(epochMetrics) as (keyof typeof epochMetrics)[]

interface Version {
  kind: BoardKey
  date: string
  revision: number
}
export interface LiveSnapshot extends Version {
  kind: 'livebench'
  origin: 'site' | 'mirror'
  scores: Record<ModelId, Partial<Record<LiveSkill, number[]>>>
  weights: Partial<Record<LiveSkill, number>>
  organizations?: Record<ModelId, string>
}
export interface IndexSnapshot extends Version {
  kind: 'epoch' | 'arena'
  origin: 'mirror'
  rows: Model[]
}
export type Snapshot = LiveSnapshot | IndexSnapshot

export type Model = {
  id: ModelId
  name: string
  company: Company
  open?: boolean
  scores: { Overall: number } & Partial<Record<Skill, number>>
  arena?: { battles: number; low: number; high: number; license: string; effort?: string }
}

export type Scope = 'all' | 'open' | 'saved'
export interface Filters {
  scope: Scope
  query: string
  companies: Company[]
  metric: Metric
  reversed: boolean
}
export const defaults: Filters = { scope: 'all', query: '', companies: [], metric: 'Overall', reversed: false }

// A date is meaningful only on its own board. A mirror can publish corrections on the same day.
export function isOlder(next: Version, current: Version) {
  return next.kind !== current.kind || next.date < current.date ||
    (next.date === current.date && next.revision < current.revision)
}

export function acceptable(next: Snapshot, old: Snapshot) {
  if (isOlder(next, old)) return false
  const count = (s: Snapshot) => s.kind === 'livebench' ? Object.keys(s.scores).length : s.rows.length
  if (next.date === old.date && count(next) < count(old)) return false
  // A new LiveBench edition may intentionally restart with a small model set.
  return next.kind === 'livebench' || count(next) >= count(old) * 0.7
}

export function validDate(date: string) {
  return typeof date === 'string' && /^20\d{6}$/.test(date) && date >= '20260625' &&
    new Date(date.replace(/(....)(..)(..)/, '$1-$2-$3')).toISOString().slice(0, 10).replaceAll('-', '') === date
}

function liveBoard(snapshot: LiveSnapshot) {
  const { weights, scores } = snapshot
  const first = Object.values(scores)[0]
  const skills = allSkills.filter(skill => first?.[skill])
  if (skills.length < 3 || skills.length !== Object.keys(first).length) throw Error('Unsupported categories')
  const byName = new Map<string, Model & { priority: number }>()
  let skipped = 0
  for (const [id, results] of Object.entries(scores)) {
    if (Object.keys(results).length !== skills.length) throw Error('Mismatched categories')
    const values: Model['scores'] = { Overall: 0 }
    let sum = 0
    let totalWeight = 0
    for (const key of skills) {
      const tasks = results[key]
      const weight = weights[key] ?? 1
      if (!Array.isArray(tasks) || !tasks.length || tasks.length !== first[key]!.length ||
          tasks.some(n => !Number.isFinite(n) || n < 0 || n > 100) ||
          !Number.isFinite(weight) || weight <= 0 || weight > 100) throw Error('Invalid benchmark scores')
      values[key] = tasks.reduce((a, b) => a + b, 0) / tasks.length
      sum += weight * values[key]
      totalWeight += weight
    }
    values.Overall = sum / totalWeight
    const meta = describe(id, snapshot.organizations?.[id])
    if (!meta) { skipped++; continue }
    const key = meta.company + '/' + meta.name.toLowerCase()
    const previous = byName.get(key)
    if (!previous || previous.priority < meta.priority) byName.set(key, { ...meta, scores: values })
  }
  return { models: [...byName.values()], skills, skipped }
}

function indexBoard({ rows, kind }: IndexSnapshot) {
  const supported = kind === 'epoch' ? epochSkills : []
  if (!Array.isArray(rows) || rows.length > 5000) throw Error('Invalid index')
  const skills = supported.filter(key => rows.some(m => m.scores[key] !== undefined))
  for (const { scores, arena } of rows) {
    if (!Number.isFinite(scores.Overall) || scores.Overall <= 0 || scores.Overall > 10000) throw Error('Invalid index score')
    for (const [key, value] of Object.entries(scores)) {
      if (key !== 'Overall' && (!skills.some(k => k === key) || !Number.isFinite(value) || value < 0 || value > 100)) {
        throw Error('Invalid supplemental benchmark')
      }
    }
    if (kind === 'arena') {
      if (!arena || !Number.isSafeInteger(arena.battles) || arena.battles < 1 ||
          !Number.isFinite(arena.low) || !Number.isFinite(arena.high) ||
          scores.Overall < arena.low || scores.Overall > arena.high ||
          !validText(arena.license) || (arena.effort !== undefined && !validText(arena.effort))) {
        throw Error('Invalid Arena statistics')
      }
    } else if (arena) throw Error('Mixed sources')
  }
  return { models: rows, skills, skipped: 0 }
}

export function validText(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 200 && value.trim().length > 0
}

export function createBoard(snapshot: Snapshot, expected?: BoardKey) {
  const { date, kind, revision, origin } = snapshot
  if (!isBoard(kind) || (expected && kind !== expected) || !validDate(date) ||
    !Number.isSafeInteger(revision) || revision < 1 ||
    !(origin === 'mirror' || (origin === 'site' && kind === 'livebench'))) throw Error('Invalid release')
  const edition = date.replace(/(....)(..)(..)/, '$1.$2.$3')
  const info = sources[kind]
  const source = dataLink(kind, date, revision, origin === 'site')
  const weights: Partial<Record<Skill, number>> = snapshot.kind === 'livebench' ? snapshot.weights : {}
  const { models, skills, skipped }: { models: Model[]; skills: Skill[]; skipped: number } =
    snapshot.kind === 'livebench' ? liveBoard(snapshot) : indexBoard(snapshot)
  if (models.length < 3 || models.some(m => !validText(m.id) || !validText(m.name) || !validText(m.company) ||
    (m.open !== undefined && typeof m.open !== 'boolean'))) throw Error('Invalid model metadata')
  const modelById = new Map(models.map(m => [m.id, m]))
  if (modelById.size !== models.length) throw Error('Duplicate model ID')
  const measures: Metric[] = ['Overall', ...skills]
  const label = (metric: Metric) => metric === 'Overall' ? info.title : metrics[metric]
  // A missing subtest must never become a zero, a rank, or a comparison winner.
  const lists = new Map(measures.map(metric => [metric, models
    .filter(m => Number.isFinite(m.scores[metric]))
    .sort((a, b) => b.scores[metric]! - a.scores[metric]! || b.scores.Overall - a.scores.Overall)]))
  const rankBy = (metric: Metric) => lists.get(metric) ?? []
  const ranking = rankBy('Overall')
  const companies = [...new Set(ranking.map(m => m.company))]
  const ceiling = kind === 'livebench' ? 100 : ranking[0].scores.Overall
  const bar = (model: Model, metric: Metric = 'Overall') =>
    metric === 'Overall' ? model.scores.Overall / ceiling * 100 : model.scores[metric]

  function filterRanking(filters: Filters, saved: ModelId[]) {
    return rankBy(filters.metric).map((model, i) => ({ model, place: i + 1 }))
      .filter(({ model }) => {
        if (filters.scope === 'open' && !model.open) return false
        if (filters.scope === 'saved' && !saved.includes(model.id)) return false
        if (filters.companies.length && !filters.companies.includes(model.company)) return false
        return matches(model, filters.query)
      })
  }
  return { edition, source, date, revision, origin, kind, info, label, bar, skills, measures, weights, skipped,
    models, rankBy, ranking, companies, modelById, filterRanking }
}

export type Board = ReturnType<typeof createBoard>

export function toggle<T>(items: T[], item: T) {
  return items.includes(item) ? items.filter(value => value !== item) : [...items, item]
}

export function score(model: Model, metric: Metric = 'Overall') {
  return model.scores[metric]?.toFixed(model.arena ? 1 : 2) ?? '—'
}
