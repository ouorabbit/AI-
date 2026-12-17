import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { createBoard, acceptable, type Board, type Snapshot } from './ranking'
import { bundled } from './snapshots'
import type { BoardKey } from './boards'

const cacheKey = (kind: BoardKey) => 'rankai.cache.2.' + kind
const offline = import.meta.env.MODE === 'offline'
const portable = import.meta.env.MODE === 'portable' || location.protocol === 'file:'
const successTTL = 6 * 3600_000
const retryTTL = 15 * 60_000

type Status = 'checking' | 'site' | 'mirror' | 'stale' | 'offline'
type Feed = { board: Board; status: Status; checkedAt?: number; refresh?: () => void }
type ResponseData = { snapshot: Snapshot; status: 'site' | 'mirror' | 'stale'; checkedAt: number; refreshIn: number }

function readCache(kind: BoardKey) {
  const fallback = bundled[kind]
  if (offline) return fallback
  try {
    const raw = localStorage.getItem(cacheKey(kind))
    if (raw) {
      const snapshot = JSON.parse(raw)
      createBoard(snapshot, kind)
      if (acceptable(snapshot, fallback)) return snapshot as Snapshot
    }
  } catch { /* Damaged or unavailable browser storage. */ }
  return fallback
}

async function latest(kind: BoardKey, signal: AbortSignal, manual: boolean): Promise<ResponseData> {
  if (!portable) {
    const response = await fetch('./api/rankings?board=' + kind + (manual ? '&refresh=1' : ''), { signal })
    if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
      return response.json()
    }
    // Static hosting can return its index page or a 404 for the Node endpoint.
    if (!response.ok && response.status !== 404) throw Error('Update service unavailable')
  }
  const { directSnapshot } = await import('./feeds/direct')
  const snapshot = await directSnapshot(kind, signal)
  return { snapshot, status: 'mirror', checkedAt: Date.now(), refreshIn: successTTL }
}

export const FeedContext = createContext<Feed>({ board: createBoard(bundled.livebench), status: 'checking' })
export function useBoard() { return useContext(FeedContext).board }

// BoardView is keyed by source. Changing boards cancels the previous request.
export function useFeed(kind: BoardKey) {
  const manualCheck = useRef<() => void>(() => {})
  const [initial] = useState(() => readCache(kind))
  const [feed, update] = useState<Feed>(() => ({
    board: createBoard(initial, kind), status: offline ? 'offline' : 'checking',
  }))
  useEffect(() => {
    if (offline) return
    let best = initial
    let controller: AbortController | undefined
    let nextCheck = 0
    let timer = 0
    const key = cacheKey(kind)

    function schedule(delay: number) {
      nextCheck = Date.now() + delay
      timer = window.setTimeout(check, delay)
    }

    const check = () => run(false)
    async function run(manual: boolean) {
      if (controller || document.hidden || (!manual && Date.now() < nextCheck)) return
      if (manual) update(prev => ({ ...prev, status: 'checking' }))
      clearTimeout(timer)
      controller = new AbortController()
      let delay = retryTTL
      try {
        const { snapshot, status, checkedAt, refreshIn } = await latest(kind,
          AbortSignal.any([controller.signal, AbortSignal.timeout(55_000)]), manual)
        if (controller.signal.aborted) return
        if (!['site', 'mirror', 'stale'].includes(status) || !Number.isFinite(checkedAt)) throw Error('Invalid feed')
        const board = createBoard(snapshot, kind)
        if (!acceptable(snapshot, best)) throw Error('Outdated or incomplete feed')
        best = snapshot
        if (status !== 'stale') delay = successTTL
        if (Number.isFinite(refreshIn)) delay = Math.max(1000, Math.min(refreshIn, delay))
        update({ board, status, checkedAt })
        try {
          if (acceptable(snapshot, readCache(kind))) {
            localStorage.setItem(key, JSON.stringify(snapshot))
            if (portable) localStorage.setItem(key + '.time', String(status === 'stale' ? 0 : checkedAt))
          }
        } catch { /* Keep the most recent valid snapshot in memory. */ }
      } catch {
        if (controller.signal.aborted) return
        update(prev => ({ ...prev, status: 'stale', checkedAt: Date.now() }))
      }
      controller = undefined
      schedule(delay)
    }

    // Portable files have no shared server cache. Avoid downloading the same
    // multi-megabyte index every time someone switches between boards.
    let delay = 0
    if (portable) {
      try {
        const checkedAt = Number(localStorage.getItem(key + '.time'))
        const age = Date.now() - checkedAt
        if (age >= 0 && age < successTTL && best !== bundled[kind]) {
          delay = successTTL - age
          update(prev => ({ ...prev, status: 'mirror', checkedAt }))
        }
      } catch { /* Private window or local files without storage. */ }
    }
    manualCheck.current = () => run(true)
    schedule(delay)
    document.addEventListener('visibilitychange', check)
    return () => {
      controller?.abort()
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [kind, initial])
  return { ...feed, refresh: offline ? undefined : () => manualCheck.current() }
}
