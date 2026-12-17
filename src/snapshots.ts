import type { Snapshot } from './ranking.ts'
import type { BoardKey } from './boards.ts'
import livebench from './data/livebench.json' with { type: 'json' }
import epoch from './data/epoch.json' with { type: 'json' }
import arena from './data/arena.json' with { type: 'json' }

export const bundled = { livebench, epoch, arena } as Record<BoardKey, Snapshot>
