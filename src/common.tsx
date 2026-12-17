import { useEffect, useRef, type ReactNode } from 'react'
import { Brain, Calculator, CodeXml, Database, Languages, ListChecks, Bot, Layers, Search, X, Monitor, Palette, Workflow, BookOpen, Shapes, GraduationCap } from 'lucide-react'
import { icons } from './data/logos'
import { type Company, type Model } from './ranking'

export const metricIcons = {
  Overall: Layers, AIME: Calculator, ARC: Shapes, GPQA: GraduationCap, SWE: CodeXml, Browser: Monitor, Design: Palette, Research: BookOpen, 'Long Agentic': Workflow,
  Reasoning: Brain, Mathematics: Calculator, Coding: CodeXml, Language: Languages,
  'Data Analysis': Database, 'Agentic Coding': Bot, IF: ListChecks,
}

export function Logo({ company }: { company: Company }) {
  return (
    <span className="logo" data-company={company}>
      {Object.hasOwn(icons, company) ? <img src={icons[company]} alt="" /> : <span className="initials" aria-hidden="true">{company.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}</span>}
    </span>
  )
}

export function Identity({ model }: { model: Model }) {
  return <span className="identity">
    <Logo company={model.company} />
    <span className="names">
      <strong>{model.name}</strong>
      <span>{model.company}</span>
    </span>
  </span>
}

export function Meter({ value }: { value: number | undefined }) {
  if (value === undefined) return <span className="meter blank" aria-hidden="true" />
  return <span className="meter" aria-hidden="true">
    <span style={{ width: value + '%' }} />
  </span>
}

export const arenaStats = [
  { name: '對戰次數', value: (m: Model) => m.arena!.battles.toLocaleString('zh-TW') },
  { name: '95% 信賴區間', value: (m: Model) => m.arena!.low.toFixed(1) + ' – ' + m.arena!.high.toFixed(1) },
  { name: '推理設定', value: (m: Model) => m.arena!.effort ?? '—' },
]

export function Dialog({ title, close, children, variant = '' }: {
  title: ReactNode
  close: () => void
  children: ReactNode
  variant?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return <dialog ref={ref} onCancel={close} onClick={event => {
    if (event.target === event.currentTarget) close()
  }} className={variant} aria-labelledby="dialog-title">
    <div className="dialog-inner">
      <div className="dialog-head">
        <h2 id="dialog-title">{title}</h2>
        <button className="icon-button close" onClick={close} aria-label="關閉"><X /></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function SearchBox({ value, onChange, placeholder = '搜尋模型或公司' }: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey &&
        document.activeElement?.tagName !== 'INPUT' &&
        (!document.querySelector('dialog[open]') || input.current?.closest('dialog[open]'))) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])
  return <div className="search">
    <Search />
    <input ref={input} type="text" enterKeyHint="search" placeholder={placeholder} aria-label={placeholder}
      value={value} onChange={event => onChange(event.target.value)}
      onKeyDown={e => {
        if (e.key === 'Escape' && value) {
          e.preventDefault()
          onChange('')
        }
      }}
    />
    {value
      ? <button aria-label="清除搜尋" className="icon-button clear-search" onClick={() => {
        onChange('')
        input.current?.focus()
      }}><X /></button>
      : <kbd>/</kbd>}
  </div>
}
