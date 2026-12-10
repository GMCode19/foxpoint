import { useMemo, useState } from 'react'
import { Sheet } from './ui'
import { TrophyIcon } from './TrophyIcon'
import { TROPHIES, TROPHY, FAMILIES, computeTrophies, trophyStats, fmtBerry } from './trophies'

// i dati dei traguardi presi dall'app (tutte le stagioni, se lo script 15 è stato eseguito)
export const trophyData = d => ({
  hist: d.tro?.hist?.length ? d.tro.hist : (d.album || []),
  bounties: d.tro?.bounties?.length ? d.tro.bounties : d.bounties,
  seasons: d.tro?.seasons || [], led: d.tro?.led || [], trophies: d.tro?.trophies || [],
  entries: d.entries, tourById: d.tourById, album: d.achievements || [],
})

const tierOf = (t, lv) => lv ? t.levels[lv - 1].t : 0
const nameOf = (t, lv) => t.levels[Math.max(lv, 1) - 1].n
const fmt = (t, v) => t.berry ? fmtBerry(v) : v

export function Trophies({ d, who }) {
  const [open, setOpen] = useState(null)
  const members = useMemo(() => d.board.map(r => r.blader_id), [d])
  const data = useMemo(() => trophyData(d), [d])
  const res = useMemo(() => computeTrophies(data, who), [data, who])
  const stats = useMemo(() => trophyStats(data, members), [data, members])
  const got = TROPHIES.filter(t => res[t.k].lv > 0).length
  const lvGot = TROPHIES.reduce((s, t) => s + res[t.k].lv, 0), lvAll = TROPHIES.reduce((s, t) => s + t.levels.length, 0)

  return <>
    <div className="tro-sum">
      <span><b className="num">{got}</b> di {TROPHIES.length} traguardi<small>{lvGot} livelli su {lvAll}</small></span>
      <span className="bar" role="progressbar" aria-valuenow={lvGot} aria-valuemax={lvAll}><i style={{ width: `${lvGot / lvAll * 100}%` }} /></span>
    </div>
    {FAMILIES.map(([f, title]) => {
      const list = TROPHIES.filter(t => t.f === f)
      return (
        <section key={f} className="tro-fam">
          <h3>{title}<small>{list.filter(t => res[t.k].lv).length}/{list.length}</small></h3>
          <div className="tro-grid">
            {list.map(t => {
              const r = res[t.k], hidden = t.secret && !r.lv, multi = t.levels.length > 1
              return (
                <button key={t.k} type="button" className={'tro' + (r.lv ? ' on' : '')} onClick={() => setOpen(t.k)}
                  aria-label={hidden ? 'Traguardo segreto' : `${nameOf(t, r.lv)}${r.lv ? ', ottenuto' : ', da sbloccare'}`}>
                  <TrophyIcon t={t} tier={tierOf(t, r.lv)} size={58} hidden={hidden} label={t.label?.[Math.max(r.lv, 1) - 1]} />
                  <b>{hidden ? '???' : nameOf(t, r.lv)}</b>
                  {multi && !hidden && <span className="tro-dots" aria-hidden="true">{t.levels.map((l, i) => <i key={i} className={i < r.lv ? 't' + l.t : ''} />)}</span>}
                  {!multi && !r.lv && !hidden && t.max && r.val > 0 && <small className="num">{fmt(t, r.val)}/{fmt(t, t.max)}</small>}
                </button>
              )
            })}
          </div>
        </section>
      )
    })}
    {open && <TrophySheet t={TROPHY[open]} r={res[open]} stats={stats[open]} members={members.length} onClose={() => setOpen(null)} />}
  </>
}

function TrophySheet({ t, r, stats, members, onClose }) {
  const hidden = t.secret && !r.lv
  return (
    <Sheet onClose={onClose} label={hidden ? 'Traguardo segreto' : nameOf(t, r.lv)}>
      <div className="tro-head">
        <TrophyIcon t={t} tier={tierOf(t, r.lv)} size={104} hidden={hidden} label={t.label?.[Math.max(r.lv, 1) - 1]} />
        <div>
          <small className="eyebrow">{FAMILIES.find(f => f[0] === t.f)[1]}</small>
          <h2>{hidden ? 'Traguardo segreto' : nameOf(t, r.lv)}</h2>
          <p className="mut">{hidden ? 'Si scopre solo sbloccandolo. Continua a cacciare.' : t.d}</p>
        </div>
      </div>
      {!hidden && r.next != null && (t.max || t.levels.length > 1 || r.val > 0) && (
        <div className="tro-next">
          <span><span>{t.levels.length > 1 ? <>Prossimo: <b>{t.levels[r.lv].n}</b></> : 'Avanzamento'}</span><small className="num">{fmt(t, Math.min(r.val, r.next))} / {fmt(t, r.next)}</small></span>
          <span className="bar" role="progressbar" aria-valuenow={Math.min(r.val, r.next)} aria-valuemax={r.next}><i style={{ width: `${Math.min(r.val / r.next, 1) * 100}%` }} /></span>
        </div>
      )}
      {!hidden && t.levels.length === 1 && <p className="tro-who">{r.lv ? '✓ Ottenuto · ' : ''}{stats[0] ? `${stats[0]} su ${members} Lake Fox ${stats[0] === 1 ? 'lo ha' : 'lo hanno'}` : 'Nessun Lake Fox lo ha ancora'}</p>}
      {!hidden && t.levels.length > 1 && <div className="tro-levels">
        {t.levels.map((l, i) => (
          <div key={i} className={'tro-level' + (i < r.lv ? ' on' : '')}>
            <TrophyIcon t={t} tier={i < r.lv ? l.t : 0} size={40} label={t.label?.[i]} />
            <span><b>{l.n}</b><small>{t.u ? `${l.at} ${t.u[l.at === 1 ? 0 : 1]} · ` : ''}{stats[i] ? `${stats[i]} su ${members} Lake Fox` : 'Nessun Lake Fox, per ora'}</small></span>
            {i < r.lv && <span className="tro-ok">✓</span>}
          </div>
        ))}
      </div>}
      {t.berry && <p className="sheet-note">Contano le taglie con il valore in Berry segnato dagli admin.</p>}
      {(t.k === 'usurpatore' || t.k === 'ammazzadraghi' || t.k === 'recaduto') && r.lv > 0 && <p className="sheet-note">Vale la posizione PBI del giorno della riscossione.</p>}
    </Sheet>
  )
}

// avviso "Traguardo sbloccato" (uno o più)
export function TrophyUnlocked({ items, onClose, onShow }) {
  const first = items[0]
  return (
    <Sheet onClose={onClose} label="Traguardo sbloccato">
      <div className="tro-new">
        <small className="eyebrow">{items.length > 1 ? `${items.length} traguardi sbloccati` : 'Traguardo sbloccato'}</small>
        <div className="tro-new-icons">
          {items.slice(0, 3).map(({ t, lv }) => <TrophyIcon key={t.k + lv} t={t} tier={t.levels[lv - 1].t} size={items.length > 1 ? 84 : 120} label={t.label?.[lv - 1]} />)}
        </div>
        <h2>{nameOf(first.t, first.lv)}{items.length > 1 ? ` e ${items.length === 2 ? 'un altro' : `altri ${items.length - 1}`}` : ''}</h2>
        <p className="mut">{first.t.d}</p>
        <button type="button" onClick={onShow}>Vedi i traguardi</button>
        <button type="button" className="ghost" onClick={onClose}>Chiudi</button>
      </div>
    </Sheet>
  )
}
