import test from 'node:test'
import assert from 'node:assert/strict'
import { createBoard, defaults, matches, score, isOlder } from '../src/ranking.ts'
import { boardKeys } from '../src/boards.ts'
import { bundled } from '../src/snapshots.ts'

const live = bundled.livebench
const board = createBoard(live)

test('every embedded board is readable, normalized and strictly isolated by source', () => {
  for (const kind of boardKeys) {
    const snapshot = bundled[kind]
    const current = createBoard(snapshot, kind)
    assert.ok(current.companies.length >= 3)
    assert.equal(current.models.length, current.modelById.size)
    assert.equal(new Set(current.models.map(m => m.company + '/' + m.name)).size, current.models.length)
    assert.throws(() => createBoard(snapshot, kind === 'arena' ? 'epoch' : 'arena'))
    for (const metric of current.measures) {
      const values = current.rankBy(metric).map(m => {
        const bar = current.bar(m, metric)
        assert.ok(bar >= 0 && bar <= 100)
        return m.scores[metric]
      })
      assert.ok(values.every(Number.isFinite))
      assert.deepEqual(values, values.slice().sort((a,b) => b-a))
    }
  }
})

test('LiveBench uses the published category weights, without rounding before sorting', () => {
  assert.ok(live.date >= '20261216')
  assert.ok(board.skills.includes('Long Agentic'))
  for (const model of board.ranking) {
    let sum = 0, denominator = 0
    for (const [key, subtests] of Object.entries(live.scores[model.id])) {
      const weight = live.weights[key] ?? 1
      sum += subtests.reduce((a,b) => a + b, 0) / subtests.length * weight
      denominator += weight
    }
    assert.ok(Math.abs(sum / denominator - model.scores.Overall) < 1e-9)
  }
  if (live.date === '20261216' && live.revision === 2) {
    assert.equal(board.skipped, 0)
    assert.equal(board.ranking.length, 31)
    assert.equal(board.companies.length, 15)
    assert.deepEqual(board.ranking.slice(0, 3).map(m => [m.name, m.company, score(m)]), [
      ['Gemini 4 Neon', 'Google', '85.69'],
      ['Claude Fable 5.2', 'Anthropic', '85.12'],
      ['GPT-6.3 Astra', 'OpenAI', '85.03'],
    ])
  }
})

test('company, model and local aliases are searchable and filters preserve global ranks', () => {
  const filter = (options, saved = []) => board.filterRanking({ ...defaults, ...options }, saved)
  const first = board.ranking[0]
  const sixth = board.ranking[5]
  assert.equal(filter({ companies: [first.company] })[0].place, 1)
  assert.equal(filter({ scope: 'saved' }, [sixth.id])[0].place, 6)
  assert.equal(filter({ scope: 'saved', query: 'invalid' }, [first.id]).length, 0)
  assert.ok(filter({ scope: 'open' }).every(({ model }) => model.open === true))
  const gpt = { id: 'gpt-6.3-astra', company: 'OpenAI', name: 'GPT-6.3 Astra' }
  assert.ok(matches(gpt, 'ＧＰＴ－６．３'))
  assert.ok(matches(gpt, '63 chatgpt'))
  assert.ok(matches({id:'test', company:'Alibaba', name:'Qwen'}, '阿里巴巴'))
})

test('a new model is ranked without a code change, a new company requires attribution', () => {
  const name = 'gemini-9.9-pro-high'
  const max = Object.fromEntries(board.skills.map(k => [k, Object.values(live.scores)[0][k].map(() => 100)]))
  const data = { ...live, scores: { ...live.scores, [name]: max, 'test-family-1': max } }
  const next = createBoard(data)
  assert.equal(next.models.length, board.models.length + 1)
  assert.equal(next.ranking[0].id, name)
  assert.equal(next.ranking[0].company, 'Google')
  assert.equal(next.ranking[0].scores.Overall, 100)
  assert.equal(next.ranking[0].open, undefined)
  assert.equal(next.skipped, board.skipped + 1)
  const attributed = createBoard({ ...data, organizations: { ...live.organizations, 'test-family-1': 'Test Lab' } })
  assert.equal(attributed.skipped, board.skipped)
  assert.ok(attributed.companies.includes('Test Lab'))
})

test('out of range scores, malformed rows, dates and invalid weights are rejected', () => {
  assert.throws(() => createBoard({ ...live, date: '20270230' }))
  assert.throws(() => createBoard({ ...live, revision: -1 }))
  assert.throws(() => createBoard({ ...live, weights: { Coding: -1 } }))
  for (const Coding of [[102], [], [90,12], [NaN], [null]]) {
    const broken = { ...Object.values(live.scores)[0], Coding }
    assert.throws(() => createBoard({ ...live, scores: { ...live.scores, 'gpt-99': broken } }))
  }
  for (const kind of ['epoch', 'arena']) {
    const copy = structuredClone(bundled[kind])
    copy.rows.push(copy.rows[0])
    assert.throws(() => createBoard(copy))
    copy.rows.pop()
    copy.rows[0].scores.Overall = '100'
    assert.throws(() => createBoard(copy))
  }
})

test('Epoch missing tests are omitted only from their own ranking and never scored as zero', () => {
  const epoch = createBoard(bundled.epoch)
  assert.ok(epoch.date >= '20261217')
  assert.ok(epoch.ranking[0].scores.Overall > 100)
  assert.ok(epoch.bar(epoch.ranking[0]) === 100)
  const absent = epoch.ranking.find(m => m.scores.SWE === undefined)
  assert.equal(score(absent, 'SWE'), '—')
  assert.equal(epoch.bar(absent, 'SWE'), undefined)
  assert.equal(epoch.rankBy('SWE').includes(absent), false)
  assert.ok(epoch.rankBy('ARC').some(m => m.scores.ARC === 0))
  assert.equal(epoch.rankBy('ARC').length, epoch.filterRanking({ ...defaults, metric: 'ARC' }, []).length)
})

test('Arena scores retain their own scale, uncertainty and sample size', () => {
  const arena = createBoard(bundled.arena)
  assert.ok(arena.date >= '20261215')
  assert.deepEqual(arena.measures, ['Overall'])
  assert.ok(arena.ranking[0].scores.Overall > 1000)
  for (const model of arena.ranking) {
    assert.ok(model.arena.low <= model.scores.Overall && model.scores.Overall <= model.arena.high)
    assert.ok(model.arena.battles > 0)
  }
  const invalid = structuredClone(bundled.arena)
  invalid.rows[0].arena.high = 100
  assert.throws(() => createBoard(invalid))
})

test('version ordering uses the day, the revision within a day, and source identity', () => {
  assert.ok(isOlder(bundled.epoch, live))
  assert.ok(isOlder({ ...live, revision: 1 }, { ...live, revision: 2 }))
  assert.ok(isOlder({ ...live, date: '20260625', revision: 85 }, live))
  assert.equal(isOlder({ ...live, date: '20991231', revision: 1 }, live), false)
})

test('a successful download never resets the age of an upstream release', async () => {
  const { dataAgeWarning } = await import('../src/boards.ts')
  const day = 86_400_000
  const source = { kind: 'arena', date: '20261215' }
  const t = Date.parse('2026-12-15')
  assert.equal(dataAgeWarning(source, t + day), '')
  assert.match(dataAgeWarning(source, t + 20 * day), /20 天/)
  assert.equal(dataAgeWarning({ ...source, kind: 'livebench' }, t + 20 * day), '')
  assert.match(dataAgeWarning({ ...source, kind: 'livebench' }, t + 80 * day), /80 天/)
})
