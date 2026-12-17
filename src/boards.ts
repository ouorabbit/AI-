export const sources = {
  livebench: {
    name: 'LiveBench 2.0', title: '綜合評分', description: '實作能力', dateLabel: '評測版本',
    homepage: 'https://livebench.ai/', archive: 'https://github.com/T-Lazo/ai-leaderboard-tracker',
  },
  epoch: {
    name: 'Epoch AI', title: 'ECI 指數', description: '跨項能力指數', dateLabel: '資料快照',
    homepage: 'https://epoch.ai/eci', archive: 'https://github.com/liyupi/ai-model-world',
  },
  arena: {
    name: 'Arena', title: '盲測評分', description: '文字盲測偏好', dateLabel: '榜單日期',
    homepage: 'https://arena.ai/leaderboard/text', archive: 'https://github.com/hyfbba/ai-ranking-tracker',
  },
} as const

export type BoardKey = keyof typeof sources
export const boardKeys = Object.keys(sources) as BoardKey[]
export function isBoard(value: unknown): value is BoardKey {
  return typeof value === 'string' && Object.hasOwn(sources, value)
}

export function mirrorDirectory(date: string, revision: number) {
  return 'data/snapshots/' + date + (revision > 1 ? '/r' + revision : '')
}

export function dataLink(kind: BoardKey, date: string, revision: number, direct: boolean) {
  if (kind === 'livebench' && direct) return 'https://livebench.ai/data/' + date + '/table.csv'
  const path = {
    livebench: mirrorDirectory(date, revision) + '/table.csv',
    epoch: 'data/models.json',
    arena: 'data/text-latest.json',
  }[kind]
  return sources[kind].archive + '/blob/main/' + path
}

// Only a display warning. A successful network check does not imply a new release.
export function dataAgeWarning({ date, kind }: { date: string; kind: BoardKey }, now = Date.now()) {
  const dateUTC = Date.parse(date.replace(/(....)(..)(..)/, '$1-$2-$3') + 'T00:00:00Z')
  const days = Math.floor((now - dateUTC) / 86_400_000)
  return days >= (kind === 'livebench' ? 60 : 14) ? '這份資料距今已 ' + days + ' 天，可切換其他榜單查看近期評測。' : ''
}
