import { readFile, writeFile, rename } from 'node:fs/promises'
import { fromMirror } from '../src/feeds/livebench.ts'
import { fromArena, fromEpoch } from '../src/feeds/indices.ts'
import { createBoard, acceptable, score } from '../src/ranking.ts'

const sources = [fromMirror, fromEpoch, fromArena]
const updates = await Promise.all(sources.map(async fetch => {
  const snapshot = await fetch()
  const board = createBoard(snapshot)
  const dest = 'src/data/' + snapshot.kind + '.json'
  const current = await readFile(dest, 'utf8').catch(err => {
    if (err.code !== 'ENOENT') throw err
  })
  if (current && !acceptable(snapshot, JSON.parse(current))) throw Error('Older snapshot ' + dest)
  console.log(board.info.name, board.edition, board.ranking.length, board.companies.length,
    board.ranking.slice(0, 3).map(m => m.name + ' ' + score(m)))
  return { dest, snapshot }
}))
for (const { dest, snapshot } of updates) {
  await writeFile(dest + '.tmp', JSON.stringify(snapshot) + '\n')
  await rename(dest + '.tmp', dest)
}
