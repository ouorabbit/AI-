import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createBoard, acceptable, type Snapshot } from '../src/ranking.ts'
import { boardKeys, dataAgeWarning, isBoard, type BoardKey } from '../src/boards.ts'
import { bundled } from '../src/snapshots.ts'
import { fromMirror, fromSite } from '../src/feeds/livebench.ts'
import { fromArena, fromEpoch } from '../src/feeds/indices.ts'

const cacheDir = '.rankai'
const ttl = (status: Feed['status']) => status === 'stale' ? 15 * 60_000 : 6 * 3600_000
type Stored = { snapshot: Snapshot; syncedAt?: number }
type Feed = Stored & { checkedAt: number; status: 'site' | 'mirror' | 'stale' }
type Dependencies = {
  readers: (() => Promise<Snapshot>)[]
  load: () => Promise<Stored | undefined>
  store: (data: Stored) => Promise<void>
  now: () => number
}

function dependencies(kind: BoardKey): Dependencies {
  const cacheFile = cacheDir + '/' + kind + '.json'
  return {
    readers: { livebench: [fromMirror, fromSite], epoch: [fromEpoch], arena: [fromArena] }[kind],
    now: Date.now,
    async load() {
      return JSON.parse(await readFile(cacheFile, 'utf8'))
    },
    async store(data) {
      await mkdir(cacheDir, { recursive: true })
      const temp = cacheFile + '.' + process.pid + '.tmp'
      await writeFile(temp, JSON.stringify(data))
      await rename(temp, cacheFile)
    },
  }
}

export function makeFeed(kind: BoardKey, deps = dependencies(kind)) {
  let cached: Feed | undefined
  let pending: Promise<Feed> | undefined

  async function refresh(): Promise<Feed> {
    let previous: Stored = cached ?? { snapshot: bundled[kind] }
    if (!cached) {
      try {
        const saved = await deps.load()
        if (saved && acceptable(saved.snapshot, previous.snapshot)) {
          createBoard(saved.snapshot, kind)
          previous = saved
        }
      } catch { /* Missing, corrupt or incompatible cache. */ }
    }
    const checkedAt = deps.now()
    let best: Snapshot | undefined
    for (const read of deps.readers) {
      try {
        const snapshot = await read()
        createBoard(snapshot, kind)
        if (!acceptable(snapshot, best ?? previous.snapshot)) throw Error('Incomplete or older release')
        best = snapshot
        if (!dataAgeWarning(snapshot, checkedAt)) break
      } catch (err) {
        console.warn('RankAI: ' + kind + ' unavailable:', err instanceof Error ? err.message : 'read failed')
      }
    }
    if (!best) return { ...previous, status: 'stale', checkedAt }
    const data = { snapshot: best, syncedAt: checkedAt }
    try { await deps.store(data) } catch { console.warn('RankAI: using memory cache only') }
    return { ...data, status: best.origin, checkedAt }
  }

  return function getFeed(manual = false): Promise<Feed> {
    // A manual check can bypass the regular cache, but repeated clicks share the last minute.
    if (cached && deps.now() - cached.checkedAt < (manual ? 60_000 : ttl(cached.status))) return Promise.resolve(cached)
    // Visitors requesting the same board share one refresh. Other boards are independent.
    pending ??= refresh().then(feed => cached = feed).finally(() => { pending = undefined })
    return pending
  }
}

const feeds = new Map(boardKeys.map(kind => [kind, makeFeed(kind)]))

export async function rankingsApi(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET') {
    res.writeHead(405, { Allow: 'GET' }).end()
    return
  }
  const query = new URLSearchParams(req.url?.split('?')[1])
  const kind = query.get('board') ?? 'livebench'
  if (!isBoard(kind)) {
    res.writeHead(400).end('Unknown board')
    return
  }
  const feed = await feeds.get(kind)!(query.get('refresh') === '1')
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  const refreshIn = Math.max(1000, feed.checkedAt + ttl(feed.status) - Date.now())
  res.end(JSON.stringify({ ...feed, refreshIn }))
}
