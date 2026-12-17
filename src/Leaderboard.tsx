import { useBoard } from './useBoard'
import { useState } from 'react'
import {
  ArrowDown, ArrowUp, ArrowUpDown, Check, Layers3, LockKeyholeOpen, Plus, SearchX, SlidersHorizontal, Star, X,
} from 'lucide-react'
import {
  defaults, score, toggle,
  type Filters, type Metric, type Model, type ModelId, type Scope,
} from './ranking'
import { arenaStats, Dialog, Identity, Meter, metricIcons, SearchBox } from './common'
import gold from './assets/place-1.webp'
import silver from './assets/place-2.webp'
import bronze from './assets/place-3.webp'

const awards = [gold, silver, bronze]
const scopes = [
  { key: 'all', label: '全部模型', icon: Layers3 },
  { key: 'open', label: '開放權重', icon: LockKeyholeOpen },
  { key: 'saved', label: '我的收藏', icon: Star },
] as const

type LeaderboardProps = {
  filters: Filters
  update: (next: Filters) => void
  inspect: (m: Model) => void
  saved: ModelId[]
  favorite: (m: Model) => void
  compared: ModelId[]
  compare: (m: Model) => void
}

function Podium({ metric, inspect }: Pick<LeaderboardProps, 'inspect'> & { metric: Metric }) {
  const { rankBy, label } = useBoard()
  return <section className="podium" aria-label={label(metric) + '前三名'}>
    {rankBy(metric).slice(0, 3).map((model, i) =>
      <button className="award" key={i} onClick={() => inspect(model)}>
        <img className="place-art" alt={`第 ${i + 1} 名`} src={awards[i]} />
        <Identity model={model} />
        <span className="award-score">{score(model, metric)} <span>{label(metric)}</span></span>
      </button>
    )}
  </section>
}

function Place({ value }: { value: number }) {
  if (value > 3) return <span className="place">{value}</span>
  return <span className={'place podium-place pos-' + value}>
    <svg viewBox="0 0 46 36" fill="currentColor" aria-hidden="true">
      {[false, true].map(mirror => <g key={String(mirror)} transform={mirror ? 'translate(46) scale(-1 1)' : ''}>
        <path d="M9 7Q3 24 20 31Q4 27 6 13Z" />
        <path d="M7.3 12C7 9 8.5 6 12.2 4c-.3 3.7-2 6-4.9 8ZM6.6 16c-3-1-4.2-3.5-4-7 2.9 1.8 4 3.9 4 7Zm.9 4.8C4 20 2 18.1 1.4 14.8c3.3.9 5.2 3.1 6.1 6Zm2.4 4.5c-3.3.1-6.2-1.6-7.6-4.9 3.5.4 6.1 2.1 7.6 4.9Zm4.3 3.7c-3.2 1-6.4.2-8.7-2.9 3.9-.4 6.3.4 8.7 2.9Zm5.1 2c-2.5 2-5.7 2.4-8.9.1 3.3-1.4 6.1-1.6 8.9-.1Z" />
      </g>)}
    </svg>
    {value}
  </span>
}

function FilterDialog({ filters, update, close, saved }: Pick<LeaderboardProps, 'filters' | 'update' | 'saved'> & { close: () => void }) {
  const { companies, measures, filterRanking, label, kind } = useBoard()
  const [next, setNext] = useState(filters)
  const count = filterRanking(next, saved).length
  return <Dialog title="篩選與排名" close={close} variant="filter-dialog">
    {measures.length > 1 && <><h3>排名依據</h3>
    <div className="choices metrics">
      {measures.map(key => {
        const Icon = metricIcons[key]
        return <button key={key} aria-pressed={next.metric === key} onClick={() => setNext({ ...next, metric: key })}>
          <Icon />{label(key)}
        </button>
      })}
    </div></>}
    <h3>{kind === 'arena' ? '公司與機構' : '開發公司'} <small>可複選</small></h3>
    <div className="choices">
      <button aria-pressed={!next.companies.length} onClick={() => setNext({ ...next, companies: [] })}>{kind === 'arena' ? '全部機構' : '全部公司'}</button>
      {companies.map(company =>
        <button key={company} aria-pressed={next.companies.includes(company)} onClick={() =>
          setNext({ ...next, companies: toggle(next.companies, company) })
        }>{company}</button>
      )}
    </div>
    <div className="dialog-actions">
      <button className="secondary" onClick={() => setNext(defaults)}>全部重設</button>
      <button className="primary" onClick={() => { update(next); close() }}>顯示 {count} 個模型</button>
    </div>
  </Dialog>
}

export function Leaderboard({ filters, update, inspect, saved, favorite, compared, compare }: LeaderboardProps) {
  const { filterRanking, measures, label, kind, bar } = useBoard()
  const [filterOpen, setFilterOpen] = useState(false)
  const { reversed } = filters
  const results = filterRanking(filters, saved)
  if (reversed) results.reverse()
  const { scope, metric, query, companies: selected } = filters
  const hasFilters = selected.length > 0 || metric !== 'Overall'
  const columns = measures.slice(0, 5)
  if (!columns.includes(metric)) columns[columns.length - 1] = metric

  function chooseScope(key: Scope) {
    update({ ...filters, scope: key })
  }

  function sort(key: Metric) {
    update({ ...filters, metric: key, reversed: key === metric && !reversed })
  }

  function apply(next: Filters) {
    update({ ...next, reversed: false })
  }

  return <>
    <Podium metric={metric} inspect={inspect} />
    <section className="rank-list" aria-label="排名列表" id="list">
      <div className="toolbar">
        <div className="scope" role="group" aria-label="模型範圍">
          {scopes.map(({ key, icon: Icon, label }) =>
            <button key={key} aria-pressed={scope === key} onClick={() => chooseScope(key)}>
              <Icon />{label}
            </button>)}
        </div>
        <div className="tools">
          <SearchBox value={query} onChange={value => update({ ...filters, query: value })} />
          <button className="secondary filter" aria-haspopup="dialog" data-on={hasFilters} onClick={() => setFilterOpen(true)}>
            <SlidersHorizontal />篩選
          </button>
        </div>
      </div>
      {hasFilters && <div className="active-filters">
        {metric !== 'Overall' && <button onClick={() => sort('Overall')}>{label(metric)}排行 <X /></button>}
        {selected.map(c => <button key={c} onClick={() => update({ ...filters, companies: toggle(selected, c) })}>{c} <X /></button>)}
        <span>{results.length} 個模型</span>
      </div>}
      <div className="table-frame">
        <table className="leaderboard">
          <caption className="sr-only" aria-live="polite">{label(metric)}排名，共 {results.length} 個模型</caption>
          <thead>
            <tr>
              <th className="rank-col" scope="col">排名</th>
              <th className="model-col" scope="col">模型名稱</th>
              {columns.map(key => {
                const active = metric === key
                const SortIcon = active ? reversed ? ArrowUp : ArrowDown : ArrowUpDown
                return <th key={key} scope="col" data-active={active}
                  aria-sort={active ? reversed ? 'ascending' : 'descending' : 'none'}
                  className={key === 'Overall' ? 'score-col' : 'skill-col'}>
                  <button onClick={() => sort(key)}>{label(key)} <SortIcon /></button>
                </th>
              })}
              {kind === 'arena' && arenaStats.map(stat => <th key={stat.name} className="stat-col" scope="col">{stat.name}</th>)}
              <th scope="col" className="action-col">比較</th>
              <th scope="col" className="action-col save-col">收藏</th>
            </tr>
          </thead>
          <tbody>
            {results.map(({ model, place }) => {
              const chosen = compared.includes(model.id)
              const liked = saved.includes(model.id)
              return <tr key={model.id} onClick={() => inspect(model)}>
                <td className="rank-col"><Place value={place} /></td>
                <th className="model-col" scope="row">
                  <button className="model-link" aria-label={`查看 ${model.name}（${model.company}）`}><Identity model={model} /></button>
                </th>
                {columns.map(key => <td key={key} data-active={metric === key}
                  className={key === 'Overall' ? 'score-col' : 'skill-col'}>
                  {key === 'Overall'
                    ? <span className="score-cell">{score(model)}<Meter value={bar(model)} /></span>
                    : score(model, key)}
                </td>)}
                {kind === 'arena' && arenaStats.map(stat => <td key={stat.name} className="stat-col">{stat.value(model)}</td>)}
                <td className="action-col">
                  <button className="icon-button add" aria-label={model.name + (chosen ? ' 移出比較' : ' 加入比較')} aria-pressed={chosen}
                    onClick={e => { e.stopPropagation(); compare(model) }}>
                    {chosen ? <Check /> : <Plus />}
                  </button>
                </td>
                <td className="action-col save-col">
                  <button className="icon-button favorite" aria-label={model.name + (liked ? ' 取消收藏' : ' 加入收藏')} aria-pressed={liked}
                    onClick={e => { e.stopPropagation(); favorite(model) }}>
                    <Star fill={liked ? 'currentColor' : 'none'} />
                  </button>
                </td>
              </tr>
            })}
          </tbody>
        </table>
        {!results.length && <div className="empty">
          {scope === 'saved' && !saved.length
            ? <><Star /><h3>還沒有收藏的模型</h3><p>點選模型旁的星號，將它加入收藏。</p></>
            : <><SearchX /><h3>找不到符合的模型</h3><p>試試其他模型名稱、公司或篩選條件。</p></>}
          <button className="secondary" onClick={() => apply(defaults)}>顯示全部模型</button>
        </div>}
        {!!results.length && <div className="result-count">共 {results.length} 個模型</div>}
      </div>
    </section>
    {filterOpen && <FilterDialog filters={filters} update={apply} close={() => setFilterOpen(false)} saved={saved} />}
  </>
}
