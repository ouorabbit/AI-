import type { BoardKey } from '../boards.ts'
import { download } from './download.ts'
import { fromMirror } from './livebench.ts'
import { fromEpoch, fromArena } from './indices.ts'

export function directSnapshot(kind: BoardKey, signal: AbortSignal) {
  const load = { livebench: fromMirror, epoch: fromEpoch, arena: fromArena }[kind]
  return load(url => download(url, signal))
}
