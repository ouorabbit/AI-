import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Box, Building2, CalendarDays, CircleAlert, CircleHelp, Moon, Sun, Gauge, ChartNoAxesCombined, MessagesSquare } from 'lucide-react'
import { Leaderboard } from './Leaderboard'
import { Comparison, Companies, CompareBar } from './Explore'
import { Footer, Method, ModelDetails } from './Details'
import { FeedContext, useFeed } from './useBoard'
import { defaults, toggle, type Filters, type Model, type ModelId } from './ranking'
import { boardKeys, dataAgeWarning, isBoard, sources, type BoardKey } from './boards'
import mark from './assets/mark.svg?inline'
import './styles.css'

const pages = {
  rankings: { nav: '排行榜', title: 'AI 模型排行榜' },
  compare: { nav: '模型比較', title: '模型比較' },
  companies: { nav: '公司總覽', title: 'AI 公司總覽' },
} as const

function currentPage(): keyof typeof pages {
  if (location.hash === '#compare') return 'compare'
  if (location.hash === '#companies') return 'companies'
  return 'rankings'
}

function read(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}
function write(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* Continue without persistence. */ }
}
function readList(key: string): ModelId[] {
  try {
    const ids = JSON.parse(read(key) || '[]')
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : []
  } catch { return [] }
}

const icons = { livebench: Gauge, epoch: ChartNoAxesCombined, arena: MessagesSquare }

function App() {
  const [kind, setKind] = useState<BoardKey>(() => {
    const value = new URLSearchParams(location.search).get('board')
    return isBoard(value) ? value : 'livebench'
  })
  const [light, setLight] = useState(() => read('rankai.theme') === 'light')
  const [selections, saveSelections] = useState<Partial<Record<BoardKey, ModelId[]>>>({})
  function switchBoard(next: BoardKey) {
    if (next === kind) return
    const url = new URL(location.href)
    if (next === 'livebench') url.searchParams.delete('board')
    else url.searchParams.set('board', next)
    try { history.replaceState(null, '', url) } catch { /* Local file with restricted history. */ }
    setKind(next)
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.sources [aria-pressed=true]')?.focus({ preventScroll: true }))
  }
  return <BoardView key={kind} kind={kind} switchBoard={switchBoard} light={light} setLight={setLight}
    selection={selections[kind] ?? []} setSelection={ids => saveSelections({ ...selections, [kind]: ids })} />
}

function BoardView({ kind, switchBoard, light, setLight, selection, setSelection }: {
  kind: BoardKey
  switchBoard: (kind: BoardKey) => void
  light: boolean
  setLight: (light: boolean) => void
  selection: ModelId[]
  setSelection: (ids: ModelId[]) => void
}) {
  const feed = useFeed(kind)
  const { info, edition, companies, models, modelById, measures } = feed.board
  const warning = dataAgeWarning(feed.board) || (feed.status === 'stale' ? '更新失敗，顯示上次的有效資料' : '')
  const [page, setPage] = useState(currentPage)
  const [opened, setOpened] = useState<Model | 'method' | null>(null)
  const dialog = opened && opened !== 'method' ? modelById.get(opened.id) : opened
  const [options, update] = useState<Filters>(defaults)
  const filters = {
    ...options,
    metric: measures.includes(options.metric) ? options.metric : defaults.metric,
    companies: options.companies.filter(c => companies.includes(c)),
  }
  const savedKey = kind === 'livebench' ? 'rankai.saved' : 'rankai.saved.' + kind
  const [saved, setSaved] = useState(() => readList(savedKey))
  const selected = selection.map(id => modelById.get(id)).filter((m): m is Model => !!m)
  const setSelected = (items: Model[]) => setSelection(items.map(m => m.id))
  const [limit, setLimit] = useState(false)

  useEffect(() => {
    const changed = () => {
      setOpened(null)
      setPage(currentPage())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', changed)
    return () => window.removeEventListener('hashchange', changed)
  }, [])
  useEffect(() => {
    document.title = pages[page].title + ' · ' + info.name + ' · RankAI'
  }, [page, info])
  useEffect(() => {
    const theme = light ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f7f9fa' : '#0a0c0f')
    write('rankai.theme', theme)
  }, [light])
  useEffect(() => {
    if (!limit) return
    const timer = setTimeout(() => setLimit(false), 3200)
    return () => clearTimeout(timer)
  }, [limit])

  function favorite(model: Model) {
    const next = toggle(saved, model.id)
    setSaved(next)
    write(savedKey, JSON.stringify(next))
  }
  function compare(model: Model) {
    const next = toggle(selected, model)
    setLimit(next.length > 3)
    if (next.length <= 3) setSelected(next)
  }
  function reset() {
    update(defaults)
    window.scrollTo(0, 0)
  }
  const method = () => setOpened('method')
  const showBar = page !== 'compare' && !!selected.length
  return <FeedContext.Provider value={feed}>
    <header className="topbar">
      <div className="wrap top-inner">
        <a className="brand" href="#rankings" onClick={reset} aria-label="RankAI 首頁">
          <img src={mark} alt="" />Rank<span>AI</span>
        </a>
        <nav aria-label="主要導覽">
          {Object.entries(pages).map(([key, data]) =>
            <a key={key} href={'#' + key} aria-current={page === key ? 'page' : undefined}
              onClick={() => { if (page === key) window.scrollTo(0, 0) }}>
              {data.nav}{key === 'compare' && !!selected.length && <small>{selected.length}</small>}
            </a>)}
        </nav>
        <div className="top-actions">
          <button className="help" aria-label="評分說明" onClick={method}><CircleHelp /><span>評分說明</span></button>
          <span className="divider" />
          <button className="icon-button theme" onClick={() => setLight(!light)} aria-label={light ? '切換深色模式' : '切換淺色模式'}>
            {light ? <Moon /> : <Sun />}
          </button>
        </div>
      </div>
    </header>
    <main data-board={kind} className={'wrap content' + (showBar ? ' with-bar' : '')}>
      <div className="hero">
        <div className="terrain" aria-hidden="true" />
        <h1>{pages[page].title}</h1>
        <div className="metadata" aria-live="polite">
          <span><Box />{models.length} 個模型</span>
          <span><Building2 />{companies.length} {kind === 'arena' ? '家機構' : '家公司'}</span>
          <span><button className="edition" onClick={method} title={warning || info.dateLabel + '與更新狀態'}
            data-warning={!!warning} aria-label={info.dateLabel + ' ' + edition + ' ' + (warning || '查看更新狀態')}>
            {warning ? <CircleAlert /> : <CalendarDays />}<span className="date-title">{info.dateLabel}</span> {edition}
          </button></span>
        </div>
        <div className="sources" role="group" aria-label="排行榜來源">
          {boardKeys.map(key => {
            const Icon = icons[key]
            return <button key={key} onClick={() => switchBoard(key)} title={sources[key].description}
              aria-pressed={key === kind}><Icon />{sources[key].name}</button>
          })}
        </div>
      </div>
      {page === 'rankings' && <Leaderboard filters={filters} update={update} inspect={setOpened}
        saved={saved} favorite={favorite} compared={selected.map(m => m.id)} compare={compare} />}
      {page === 'companies' && <Companies view={company => {
        update({ ...defaults, companies: [company] })
        location.hash = 'rankings'
      }} inspect={setOpened} />}
      {page === 'compare' && <Comparison selected={selected} change={setSelected} />}
      <Footer method={method} />
    </main>
    {dialog === 'method'
      ? <Method close={() => setOpened(null)} />
      : dialog && <ModelDetails model={dialog} close={() => setOpened(null)}
          saved={saved.includes(dialog.id)} favorite={() => favorite(dialog)}
          compared={selected.includes(dialog)} compare={() => { setOpened(null); compare(dialog) }}
          showRank={metric => {
            setOpened(null)
            update({ ...defaults, metric })
            location.hash = 'rankings'
            window.scrollTo(0, 0)
          }} />}
    {showBar && <CompareBar selected={selected} remove={compare} reset={() => setSelected([])} />}
    {limit && <p role="status" className="toast">最多比較 3 個模型，請先移除其中一個。</p>}
  </FeedContext.Provider>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
