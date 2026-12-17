import { ArrowUpRight, Check, ExternalLink, Info, Plus, RefreshCw, Star } from 'lucide-react'
import { arenaStats, Dialog, Identity, Meter, metricIcons } from './common'
import { useContext } from 'react'
import { FeedContext, useBoard } from './useBoard'
import { dataAgeWarning } from './boards'
import { metrics, score, type Model, type Skill } from './ranking'

export function ModelDetails({ model, close, saved, favorite, compared, compare, showRank }: {
  model: Model
  close: () => void
  saved: boolean
  favorite: () => void
  compared: boolean
  compare: () => void
  showRank: (skill: Skill) => void
}) {
  const { ranking, rankBy, skills, info, kind } = useBoard()
  return <Dialog title={<Identity model={model} />} close={close} variant="model-dialog">
    <div className="summary">
      <div><span>榜單排名</span><strong>#{ranking.indexOf(model) + 1}</strong></div>
      <div><span>{info.title}</span><strong>{score(model)}</strong></div>
      <div><span>模型權重</span><strong>{model.open === undefined ? '未確認' : model.open ? '開放' : '未開放'}</strong></div>
    </div>
    {model.arena ? <>
      <h3>文字盲測</h3>
      <div className="definitions stats">
        {arenaStats.map(stat => <div key={stat.name}>{stat.name}<b>{stat.value(model)}</b></div>)}
        <div>模型授權<b>{model.arena.license}</b></div>
      </div>
      <p className="stat-note">信賴區間代表評分的不確定性。兩個模型的區間重疊時，請謹慎解讀名次差距。</p>
    </> : <>
    <h3>{kind === 'epoch' ? '相關評測' : '能力分項'} <small>點選查看單項排行</small></h3>
    <div className="skill-list">
      {skills.map(key => {
        const Icon = metricIcons[key]
        const rank = rankBy(key).indexOf(model) + 1
        return <button key={key} onClick={() => showRank(key)}>
          <Icon />{metrics[key]}
          <Meter value={model.scores[key]} />
          <strong>{score(model, key)}</strong>
          <span>{rank ? '#' + rank : '無資料'}</span>
          <ArrowUpRight />
        </button>
      })}
    </div>
    <p className="config">{kind === 'epoch' ? '模型代號' : '受測版本'} <code>{model.id}</code></p>
    </>}
    <div className="dialog-actions">
      <button className="secondary" aria-pressed={saved} onClick={favorite}>
        <Star fill={saved ? 'currentColor' : 'none'} />{saved ? '已收藏' : '收藏'}
      </button>
      <button className="primary" onClick={compare}>
        {compared ? <Check /> : <Plus />}{compared ? '移出比較' : '加入比較'}
      </button>
    </div>
  </Dialog>
}

const descriptions: Record<Skill, string> = {
  Reasoning: '空間、邏輯謎題與情境判斷',
  Coding: '撰寫、補全或修復程式碼',
  Mathematics: '競賽題、微積分與進階數學',
  Language: '詞語關聯、情節排序與錯字辨識',
  'Data Analysis': '分析事件、合併與轉換表格',
  'Agentic Coding': '以程式代理完成軟體任務',
  IF: '依指定條件改寫、創作與摘要',
  'Long Agentic': '連續多輪自主執行複雜任務',
  Design: '製作符合需求的視覺成品',
  Research: '查找資訊、整合證據與分析',
  Browser: '透過瀏覽器完成網頁操作',
  AIME: '數學競賽解題',
  GPQA: 'GPQA Diamond 高階科學問答',
  ARC: '從圖像範例歸納規則',
  SWE: 'SWE-bench Verified 軟體問題修復',
}

const statusText = {
  checking: '正在檢查更新',
  site: '已與 LiveBench 同步',
  mirror: '已同步公開快照',
  stale: '更新失敗，沿用上次的有效資料',
  offline: '離線版，使用內建快照',
}

const cc = 'https://creativecommons.org/licenses/by/4.0/'

export function Method({ close }: { close: () => void }) {
  const { board, status, checkedAt, refresh } = useContext(FeedContext)
  const { kind, info, edition, source, skills, weights, skipped } = board
  const warning = dataAgeWarning(board)
  return <Dialog title="評分說明" close={close} variant="method-dialog">
    <div className="sync-status">
      <b>{info.name} · {info.dateLabel} {edition}</b>
      <div className="sync-controls">
        <div role="status">
          <p>{statusText[status]}</p>
          {checkedAt && <p>上次檢查　{new Date(checkedAt).toLocaleString('zh-TW', { dateStyle: 'short', timeStyle: 'medium' })}</p>}
        </div>
        {refresh && <button className="secondary" onClick={refresh} disabled={status === 'checking'}>
          <RefreshCw />重新檢查
        </button>}
      </div>
      {warning && <p className="age-warning">{warning}</p>}
    </div>
    {kind === 'livebench' && <>
      <h3>綜合評分怎麼算？</h3>
      <p>LiveBench 以實際任務測試模型。將 {skills.length} 類成績依下列權重加權平均，滿分 100 分。排名採用未四捨五入的成績，單項同分時以綜合評分較高者優先。</p>
    </>}
    {kind === 'epoch' && <>
      <h3>ECI 指數是什麼？</h3>
      <p>Epoch AI 綜合多項基準測試，估計模型的整體能力。這裡直接採用 ECI 指數，分數越高代表估計能力越強。下列測試各以百分制呈現，缺少成績時以「—」表示，該模型不參與該單項排名。</p>
    </>}
    {kind === 'arena' && <>
      <h3>盲測評分怎麼看？</h3>
      <p>Arena 讓使用者在不知道模型名稱的情況下，投票選出較喜歡的回答。本榜採用文字總榜的偏好評分，越高代表回答越常獲得青睞。快照已整併同名模型的不同推理設定。</p>
      <h3>名次相近代表什麼？</h3>
      <p>對戰次數是模型參與比較的次數。95% 信賴區間反映評分的不確定性。區間重疊時，單看名次很難判斷兩者是否有明顯差距。「—」代表來源沒有列出推理設定。</p>
    </>}
    {skills.length > 0 && <div className="definitions">
      {skills.map(key => <div key={key}><b>{metrics[key]}{kind === 'livebench' && ' ×' + (weights[key] ?? 1)}</b>{descriptions[key]}</div>)}
    </div>}
    <h3>如何比較模型？</h3>
    <p>三個榜單的分數尺度不同，請在同一個榜單內比較。{kind !== 'livebench' && '主分數的色條以該榜最高分為基準。'}前三名與名次以全榜計算。搜尋、收藏和公司篩選只改變下方清單。</p>
    <h3>資料來源與更新</h3>
    <p>{status === 'offline'
      ? '這份離線快照不會連網。開啟連網版即可自動檢查新評測。'
      : '開啟榜單時檢查更新，成功後快取 6 小時。若失敗，保留上次的有效版本，15 分鐘後再試。'}
      {kind === 'epoch' && '日期為鏡像取得 Epoch AI 資料的時間。相同公司和名稱的模型保留較短代號。'}
      {skipped > 0 && '另有 ' + skipped + ' 筆資料因公司尚未確認而未列入。'}</p>
    <p>採用 <a href={info.homepage} target="_blank" rel="noreferrer">{info.name}</a> 的
      {board.origin === 'mirror' && <a href={info.archive} target="_blank" rel="noreferrer">公開鏡像</a>}
      資料，依 <a href={cc} target="_blank" rel="noreferrer">CC BY 4.0</a> 整理、翻譯及排名。</p>
    <a className="source-link" href={source} target="_blank" rel="noreferrer">查看榜單資料檔 <ExternalLink /></a>
  </Dialog>
}

export function Footer({ method }: { method: () => void }) {
  const { board, status } = useContext(FeedContext)
  return <footer>
    <span>資料來源 <a href={board.info.homepage} target="_blank" rel="noreferrer">{board.info.name}</a> · {board.edition} · <a href={cc} target="_blank" rel="noreferrer">CC BY 4.0</a></span>
    <button onClick={method}><Info />{statusText[status]}</button>
  </footer>
}
