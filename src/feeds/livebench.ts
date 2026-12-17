import { parse } from 'csv-parse/browser/esm/sync'
import { download, type Reader } from './download.ts'
import { allSkills, createBoard, validDate, type LiveSkill, type LiveSnapshot } from '../ranking.ts'
import { mirrorDirectory } from '../boards.ts'

const site = 'https://livebench.ai'
const archive = 'https://raw.githubusercontent.com/T-Lazo/ai-leaderboard-tracker/main'
const normalize = (name: string) => name.toLowerCase().replace(/[-_ ]/g, '')

export function parseScores(date: string, origin: LiveSnapshot['origin'], csv: string, manifest: string, revision = 1): LiveSnapshot {
  const categories = JSON.parse(manifest)
  const [header, ...rows]: string[][] = parse(csv, {
    bom: true, skip_empty_lines: true, trim: true, max_record_size: 16_384,
  })
  if (!header || !/^model(?:[_ ]?name)?$/i.test(header[0]) ||
    new Set(header).size !== header.length || rows.length > 2000) throw Error('Invalid score table')
  const org = header.findIndex(field => /^(?:company|organization|developer)$/i.test(field))
  const weights: LiveSnapshot['weights'] = {}
  const columns = new Map<LiveSkill, number[]>()
  for (const [label, tasks] of Object.entries(categories)) {
    if (label === '_overall_weights') continue
    const skill = allSkills.find(key => normalize(key) === normalize(label))
    if (!skill || columns.has(skill) || !Array.isArray(tasks) || !tasks.length) throw Error('Invalid category: ' + label)
    const indexes = tasks.map(field => header.indexOf(field))
    if (indexes.some(i => i < 1) || new Set(indexes).size !== indexes.length) throw Error('Mismatched benchmark fields')
    columns.set(skill, indexes)
    weights[skill] = categories._overall_weights?.[label] ?? 1
  }
  const scores: LiveSnapshot['scores'] = Object.create(null)
  const organizations: Record<string, string> = Object.create(null)
  for (const row of rows) {
    const id = row[0]
    if (!id || id.length > 160 || id in scores) throw Error('Missing or duplicate model')
    const results: LiveSnapshot['scores'][string] = {}
    for (const [skill, indexes] of columns) {
      results[skill] = indexes.map(i => row[i] === '' ? NaN : Number(row[i]))
    }
    scores[id] = results
    if (org > 0 && row[org] && row[org].length < 70) organizations[id] = row[org]
  }
  const snapshot: LiveSnapshot = { kind: 'livebench', date, revision, origin, weights, scores, organizations }
  createBoard(snapshot) // Verify the entire release before replacing the last good snapshot.
  return snapshot
}

export async function fromSite(read: Reader = download) {
  const html = await read(site + '/')
  // Only extract static release IDs, never run vendor JavaScript or follow arbitrary URLs.
  const path = html.match(/static\/js\/main\.[a-f0-9]+\.js/)?.[0]
  if (!path) throw Error('Missing LiveBench index')
  const bundle = await read(site + '/' + path)
  const arrays = bundle.match(/\[(?:\s*["']20\d{6}["']\s*,?)+\s*\]/g) ?? []
  const date = arrays.flatMap(a => a.match(/20\d{6}/g) ?? []).sort().at(-1)
  if (!date) throw Error('No LiveBench 2 release')
  const base = site + '/data/' + date
  const [csv, manifest] = await Promise.all([read(base + '/table.csv'), read(base + '/categories.json')])
  return parseScores(date, 'site', csv, manifest)
}

// The v1 website archive stopped carrying new releases. The v2 mirror includes
// a revision, a row count, and a digest for each of the upstream files.
export async function fromMirror(read: Reader = download) {
  const index = JSON.parse(await read(archive + '/data/releases.json'))
  const date = index.latest
  if (!validDate(date) || !Array.isArray(index.releases)) throw Error('Invalid LiveBench release list')
  const release = index.releases.find((r: { date: string }) => r.date === date)
  const revision = release?.revision
  if (!Number.isSafeInteger(revision) || revision < 1) throw Error('Invalid revision')
  const base = archive + '/' + mirrorDirectory(date, revision) + '/'
  const [metaText, table, categories] = await Promise.all([
    read(base + '_meta.json'), read(base + 'table.csv'), read(base + 'categories.json'),
  ])
  const meta = JSON.parse(metaText)
  if (meta.date !== date || meta.revision !== revision) throw Error('Mismatched release')
  for (const [file, body] of Object.entries({ 'table.csv': table, 'categories.json': categories })) {
    const item = meta.files[file]
    const bytes = new TextEncoder().encode(body)
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
    if (!item?.present || item.url !== site + '/data/' + date + '/' + file ||
        item.bytes !== bytes.byteLength || item.sha256 !== hash) {
      throw Error('Unverified file: ' + file)
    }
  }
  const snapshot = parseScores(date, 'mirror', table, categories, revision)
  if (Object.keys(snapshot.scores).length !== release.models) throw Error('Incomplete release')
  return snapshot
}
