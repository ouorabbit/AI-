import { useState } from 'react'
import { ArrowRight, ArrowUpRight, ChartNoAxesColumn, ChevronDown, Plus, SearchX, X } from 'lucide-react'
import { arenaStats, Dialog, Identity, Logo, Meter, metricIcons, SearchBox } from './common'
import { useBoard } from './useBoard'
import { matches, score, type Company, type Model } from './ranking'

export function Companies({ view, inspect }: {
  view: (company: Company) => void
  inspect: (model: Model) => void
}) {
  const { companies, ranking, bar } = useBoard()
  return <section className="companies" aria-label="各公司綜合評分最高的模型">
    {companies.map(company => {
      const group = ranking.filter(m => m.company === company)
      const leader = group[0]
      return <article className="company" key={company}>
        <button className="company-model" onClick={() => inspect(leader)}>
          <Identity model={leader} /><ArrowUpRight />
        </button>
        <div className="company-score">
          <span>公司最高分</span><b>{score(leader)}</b><Meter value={bar(leader)} />
        </div>
        <button className="company-more" onClick={() => view(company)}>
          查看 {company} 的 {group.length} 個模型 <ArrowRight />
        </button>
      </article>
    })}
  </section>
}

function Picker({ selected, choose, close }: {
  selected: Model[]
  choose: (m: Model) => void
  close: () => void
}) {
  const { ranking } = useBoard()
  const [query, search] = useState('')
  const options = ranking.filter(m => !selected.includes(m) && matches(m, query))
  return <Dialog close={close} title="選擇比較模型" variant="picker">
    <SearchBox value={query} onChange={search} />
    <div className="picker-list">
      {options.map(m => <button key={m.id} onClick={() => choose(m)}>
        <Identity model={m} /><span>{score(m)}</span><Plus />
      </button>)}
      {!options.length && <div className="empty"><SearchX />沒有其他符合的模型</div>}
    </div>
  </Dialog>
}

export function Comparison({ selected, change }: {
  selected: Model[]
  change: (items: Model[]) => void
}) {
  const { ranking, measures, skills, label, bar, kind } = useBoard()
  const [picking, setPicking] = useState<number | null>(null)
  return <section className="comparison">
    <div className="compare-slots">
      {[0, 1, 2].map(i => {
        const model = selected[i]
        return model
          ? <div className="slot" key={model.id}>
              <button aria-label={model.name + ' 移出比較'} className="icon-button remove" onClick={() => change(selected.filter(m => m !== model))}><X /></button>
              <button className="change" onClick={() => setPicking(i)}>
                <Identity model={model} /><span>更換模型 <ChevronDown /></span>
              </button>
            </div>
          : <button className="slot new" key={i} onClick={() => setPicking(i)}><Plus />加入模型</button>
      })}
    </div>
    <div className="table-frame">
      {selected.length > 0
        ? <table className="compare-table">
            <thead><tr>
              <th>評分項目</th>
              {selected.map(m => <th key={m.id}>{m.name}</th>)}
            </tr></thead>
            <tbody>
              {measures.map(key => {
                const values = selected.map(m => m.scores[key]).filter((n): n is number => n !== undefined)
                const best = Math.max(...values)
                const Icon = metricIcons[key]
                return <tr key={key}>
                  <th scope="row"><span><Icon />{label(key)}</span></th>
                  {selected.map(m => <td key={m.id} data-best={values.length > 1 && best === m.scores[key]}>
                    <span>{score(m, key)}<Meter value={bar(m, key)} /></span>
                  </td>)}
                </tr>
              })}
              {kind === 'arena' && arenaStats.map(stat => <tr key={stat.name} className="compare-stat">
                <th scope="row">{stat.name}</th>
                {selected.map(m => <td key={m.id}>{stat.value(m)}</td>)}
              </tr>)}
            </tbody>
          </table>
        : <div className="empty">
            <ChartNoAxesColumn /><h2>選擇模型來比較</h2>
            <p>最多同時比較 3 個模型的{label('Overall')}{kind === 'arena' ? '、對戰次數與信賴區間' : '與 ' + skills.length + ' 項測試成績'}。</p>
            <button className="primary" onClick={() => change(ranking.slice(0, 3))}>比較榜單前三名 <ArrowRight /></button>
          </div>}
    </div>
    {!!selected.length && <div className="compare-caption">
      <span>{selected.length === 1 ? '再加入一個模型，即可比較各項分數。' : '各項最高分以亮色標示。'}</span>
      <button onClick={() => change([])}>清空比較</button>
    </div>}
    {picking !== null && <Picker selected={selected} close={() => setPicking(null)} choose={m => {
      const next = [...selected]
      next.splice(picking, 1, m)
      change(next)
      setPicking(null)
    }} />}
  </section>
}

export function CompareBar({ selected, remove, reset }: {
  selected: Model[]
  remove: (model: Model) => void
  reset: () => void
}) {
  return <aside className="compare-bar" aria-label="已選擇的模型">
    <button className="icon-button" aria-label="清空比較" onClick={reset}><X /></button>
    <div className="bar-models">
      {selected.map(model => <button key={model.id} onClick={() => remove(model)} aria-label={model.name + ' 移出比較'}>
        <Logo company={model.company} /><span>{model.name}</span><X />
      </button>)}
    </div>
    <a className="primary" href="#compare">模型比較 ({selected.length}/3) <ArrowRight /></a>
  </aside>
}
