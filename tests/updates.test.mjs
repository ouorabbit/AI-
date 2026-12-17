import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { makeFeed } from '../server/feed.ts'
import { fromMirror, fromSite, parseScores } from '../src/feeds/livebench.ts'
import { fromEpoch, fromArena } from '../src/feeds/indices.ts'
import { createBoard } from '../src/ranking.ts'
import { bundled } from '../src/snapshots.ts'

// Small synthetic inputs test the protocol. They are never served to visitors.
const csv = 'model,r1,r2,c,a\n"Claude Test",50,70,80,20\nGPT-99,25,25,25,25\nGemini-99,30,30,30,30'
const manifest = JSON.stringify({ Reasoning:['r1','r2'], Coding:['c'], 'Long Agentic':['a'], _overall_weights:{'Long Agentic':2} })
const unavailable = async () => { throw new Error('simulated outage') }
const hour = 3_600_000
const live = bundled.livebench
const updated = (revision = live.revision + 1) => ({ ...live, revision })

test('discovers official releases without evaluating remote JavaScript', async () => {
  const responses = new Map([
    ['/', '<script src="./static/js/main.9012abcd.js"></script>'],
    ['/static/js/main.9012abcd.js', 'throw Error();const dates=["20261115","20261014"]'],
    ['/data/20261115/table.csv', csv],
    ['/data/20261115/categories.json', manifest],
  ])
  const snapshot = await fromSite(async url => {
    assert.equal(new URL(url).origin, 'https://livebench.ai')
    return responses.get(new URL(url).pathname)
  })
  const board = createBoard(snapshot)
  assert.equal(board.edition, '2026.11.15')
  assert.equal(board.ranking[0].scores.Overall, 45)
  assert.equal(board.ranking[0].scores.Reasoning, 60)
  assert.equal(board.skills.length, 3)
  assert.equal(board.ranking[0].scores.Language, undefined)
})

function mirror(revision = 2, override = {}) {
  const date = '20261216'
  const data = { 'table.csv': csv, 'categories.json': manifest }
  const files = {}
  for (const [file, text] of Object.entries(data)) {
    files[file] = {
      present: true, url: 'https://livebench.ai/data/' + date + '/' + file,
      bytes: Buffer.byteLength(text), sha256: createHash('sha256').update(text).digest('hex'),
    }
  }
  const responses = {
    'releases.json': JSON.stringify({ latest: date, releases: [{ date, revision, models: 3 }] }),
    '_meta.json': JSON.stringify({ date, revision, files }), ...data, ...override,
  }
  return url => {
    assert.equal(new URL(url).origin, 'https://raw.githubusercontent.com')
    if (!url.endsWith('/releases.json')) {
      assert.ok(url.includes('/data/snapshots/' + date + (revision > 1 ? '/r' + revision : '') + '/'))
    }
    return responses[url.split('/').at(-1)]
  }
}

test('LiveBench selects the correct mirror revision and validates metadata, bytes, row counts and hashes', async () => {
  for (const revision of [1, 2, 11]) {
    const snapshot = await fromMirror(mirror(revision))
    assert.equal(snapshot.revision, revision)
    assert.equal(snapshot.origin, 'mirror')
    assert.equal(snapshot.date, '20261216')
  }
  await assert.rejects(fromMirror(mirror(2, { 'table.csv': csv.replace('80', '90') })), /Unverified/)
  await assert.rejects(fromMirror(mirror(2, { 'categories.json': manifest + ' ' })), /Unverified/)
  await assert.rejects(fromMirror(mirror(2, { '_meta.json': '{}' })), /Mismatched/)
  await assert.rejects(fromMirror(mirror(2, { 'releases.json': JSON.stringify({
    latest: '20261216', releases: [{ date:'20261216', revision:2, models:4 }],
  }) })), /Incomplete/)
  for (const broken of [csv + '\nGPT-99,20,10,30,40', csv.replace('80,20','80,'), csv.replace('r1,r2','r1,r9'), '<html>Error</html>']) {
    assert.throws(() => parseScores('20261115', 'site', broken, manifest))
  }
})

test('Epoch imports only attributed results, using the upstream snapshot time and deterministic aliases', async () => {
  const epoch = {
    sources: { 'epoch.ai': { ok: true, fetchedAt: '2026-12-17T01:42:01.707Z' } },
    vendors: [{id: 'test', name: 'Test Lab'}],
    models: ['a-long', 'a', 'b', 'c', 'd'].map((id, i) => ({
      id, vendorId: 'test', name: id[0].toUpperCase(),
      benchmarks: { eci: 171 - i, aime: 0, gpqa_diamond: 80 },
      provenance: { 'benchmarks.eci': i === 4 ? 'other' : 'epoch.ai', 'benchmarks.aime': 'epoch.ai' },
    })),
  }
  const read = async () => JSON.stringify(epoch)
  const results = await fromEpoch(read)
  assert.equal(results.date, '20261217')
  assert.equal(results.rows.length, 3)
  assert.equal(results.rows[0].company, 'Test Lab')
  assert.equal(results.rows[0].id, 'a')
  assert.deepEqual(results.rows[0].scores, { Overall: 170, AIME: 0 })
  epoch.sources['epoch.ai'].ok = false
  await assert.rejects(fromEpoch(read))
})

test('Arena uses the upstream text date and validates battles, source and confidence interval', async () => {
  const arena = {
    board: 'text', resultDate: '2026-12-15', fetchedAt: Date.parse('2026-12-17T00:00:00Z'),
    entries: [1, 2, 3].map(rank => ({
      rank, vendor: 'google', name: 'Test ' + rank, license: 'Apache 2.0', battles: 1240,
      score: 1500 - rank, scoreLower: 1490, scoreUpper: 1510,
    })),
  }
  const read = async () => JSON.stringify(arena)
  const results = await fromArena(read)
  assert.equal(results.date, '20261215')
  assert.equal(results.rows[0].open, true)
  assert.equal(results.rows[0].arena.battles, 1240)
  arena.board = 'vision'
  await assert.rejects(fromArena(read))
  arena.board = 'text'
  for (const broken of [{ battles: null }, { scoreLower: 2000 }, { scoreUpper: 1200 }, { rank: 7 }, { vendor: '' }]) {
    const original = arena.entries[0]
    arena.entries[0] = { ...original, ...broken }
    await assert.rejects(fromArena(read))
    arena.entries[0] = original
  }
})

function deps(readers, options = {}) {
  return { readers, load: async () => undefined, store: async () => {}, now: () => 0, ...options }
}

test('concurrent requests share one refresh and get new revisions after six hours', async () => {
  let calls = 0, time = 0, last
  const read = makeFeed('livebench', deps([async () => updated(live.revision + ++calls)], {
    store: async s => { last = s }, now: () => time,
  }))
  const [a,b] = await Promise.all([read(),read()])
  assert.equal(a,b)
  assert.equal(calls,1)
  time += 6 * hour - 1
  assert.equal((await read()).snapshot.revision, live.revision + 1)
  time++
  assert.equal((await read()).snapshot.revision, live.revision + 2)
  assert.equal(calls,2)
  assert.equal(last.snapshot.revision,live.revision + 2)
})

test('failed refresh keeps persisted results, blocks rollbacks and retries after 15 minutes', async () => {
  let time = 0, ok = false
  const previous = { snapshot: updated(), syncedAt: -hour }
  const read = makeFeed('livebench', deps([
    () => ok ? updated(live.revision + 2) : unavailable(), async () => live,
  ], { load: async () => previous, now: () => time }))
  const restored = await read()
  assert.equal(restored.status,'stale')
  assert.deepEqual(restored.snapshot,previous.snapshot)
  ok = true
  time = hour / 4 - 1
  assert.equal((await read()).status,'stale')
  time++
  assert.equal((await read()).snapshot.revision, live.revision + 2)
})

test('cold starts can use the complete offline set or a valid secondary source', async () => {
  const cold = await makeFeed('livebench', deps([unavailable]))()
  assert.deepEqual(cold.snapshot,live)
  assert.equal(cold.status,'stale')
  const alternate = await makeFeed('livebench', deps([unavailable, async () => updated()]))()
  assert.equal(alternate.status, 'mirror')
  const old = { ...live, date: '20260625', revision: 1 }
  const saved = await makeFeed('livebench', deps([async () => old], { load: async () => ({ snapshot: old }) }))()
  assert.deepEqual(saved.snapshot, live)
  assert.equal(saved.status, 'stale')
})

test('the API cannot replace one source with another or accept a truncated response', async () => {
  const partial = { ...bundled.arena, rows: bundled.arena.rows.slice(0, 5) }
  const feed = await makeFeed('arena', deps([async () => bundled.epoch, async () => partial], {
    load: async () => ({ snapshot: bundled.epoch }),
  }))()
  assert.equal(feed.status, 'stale')
  assert.deepEqual(feed.snapshot, bundled.arena)
})

test('manual checks get fresh data and repeated clicks share one minute of cache', async () => {
  let time = 0, calls = 0
  const read = makeFeed('livebench', deps([async () => updated(live.revision + ++calls)], { now: () => time }))
  await read()
  time = 59_999
  await read(true)
  assert.equal(calls, 1)
  time += 1
  await read()
  assert.equal(calls, 1)
  const [first, second] = await Promise.all([read(true), read(true)])
  assert.equal(first, second)
  assert.equal(calls, 2)
  assert.equal(first.snapshot.revision, live.revision + 2)
})

test('a reachable but aged mirror triggers a search for a newer LiveBench release', async () => {
  const day = 86400_000
  const today = Date.parse(live.date.replace(/(....)(..)(..)/, '$1-$2-$3')) + 61 * day
  const newer = { ...live, date: new Date(today).toISOString().slice(0, 10).replaceAll('-', ''), revision: 1, origin: 'site' }
  const feed = makeFeed('livebench', deps([async () => live, async () => newer], { now: () => today }))
  const next = await feed()
  assert.equal(next.status, 'site')
  assert.deepEqual(next.snapshot, newer)
})
