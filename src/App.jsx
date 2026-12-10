import { lazy, Suspense, useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { sb, LOGO, PHOTO_BUCKET, AVATAR_BUCKET, err, fetchAll, once, loadPhotos, loadAvatars, RARITIES, want3d } from './lib'
import { Auth, NewPassword, Join } from './Auth'
import { Profile } from './Profile'
import { Ranked } from './Ranked'
import { AdminPanel } from './Admin'
import { BountyBoard } from './Bounties'
import { Leaderboard } from './Leaderboard'
import { AlbumView } from './Album'
import { CropModal } from './Crop'
import { UIHost, ask, toast } from './ui'
import { Icon } from './icons'
import { TrophyUnlocked, trophyData } from './Trophies'
import { computeTrophies, unlockedKeys, TROPHY } from './trophies'

// l'apertura delle bustine (con GSAP) si scarica solo quando c'è davvero una carta da sbloccare
const Unlock = lazy(() => import('./Unlock').then(m => ({ default: m.Unlock })))

// avviso "nuova carta": intanto si prepara la bustina 3D, così al tocco parte subito
function Warm3D() { useEffect(() => { if (want3d()) import('./Pack3D').catch(() => {}) }, []); return null }

export default function App() {
  const [session, setSession] = useState(undefined), [recovery, setRecovery] = useState(false)
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = sb.auth.onAuthStateChange((ev, s) => {
      if (ev === 'PASSWORD_RECOVERY') setRecovery(true)
      if (ev === 'SIGNED_OUT') clearCache()   // dati del team non lasciati sul telefono dopo l'uscita
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return <>
    {session === undefined ? <Splash /> : recovery ? <NewPassword done={() => setRecovery(false)} /> : session ? <Home user={session.user} /> : <Auth />}
    <UIHost />
  </>
}

const Splash = () => <div className="splash"><img src={LOGO} alt="Lake Fox" /></div>

function Home({ user }) {
  const [m, setM] = useState(() => readCache('fx-member-' + user.id))
  const load = useCallback(async () => {
    const { data, error } = await sb.from('team_members')
      .select('role, team_id, teams(name, participation_points), bladers!inner(id, nickname, user_id)')
      .eq('status', 'active').eq('bladers.user_id', user.id)
    if (error) {   // senza rete con dati salvati: niente errore, ci pensa l'avviso "Sei offline"
      if (m === undefined) { setM(null); return err(error) }
      return /fetch|network|load failed/i.test(error.message || '') ? undefined : err(error)
    }
    setM(data[0] || null)
    writeCache('fx-member-' + user.id, data[0] || null)
  }, [user.id])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])
  if (m === undefined) return <Splash />
  return m ? <Team key={m.team_id} m={m} /> : <Join user={user} out={<button className="ghost" onClick={() => sb.auth.signOut()}>Esci</button>} onDone={load} />
}

// ultimi dati letti, salvati sul telefono: l'app si apre subito e funziona anche senza rete (in sola lettura)
function readCache(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : undefined } catch { return undefined } }
function clearCache() { try { Object.keys(localStorage).filter(k => k.startsWith('fx-')).forEach(k => localStorage.removeItem(k)) } catch { /* niente da pulire */ } }
function writeCache(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* spazio pieno o modalità privata */ } }

const HASH = { rank: 'classifica', bounty: 'taglie', ranked: 'ranked', profile: 'profilo', admin: 'admin', album: 'album' }
const TITLE = { rank: 'Classifica', bounty: 'Taglie', ranked: 'Ranked', profile: 'Profilo', admin: 'Admin', album: 'Album' }
let staticData = null   // tabella punti PBI: non cambia, la leggo una volta sola

// dati per i traguardi: tutte le stagioni (le riscossioni approvate, le taglie, la classifica finale) e i traguardi registrati dal database.
// Non devono mai bloccare l'app: se qualcosa manca (per esempio lo script 15 non ancora eseguito) si usa quello che c'è.
async function loadTrophyData(team) {
  const safe = p => p.catch(() => [])
  const [hist, bounties, seasons, led, trophies] = await Promise.all([
    safe(fetchAll(() => sb.from('claims').select('*').eq('team_id', team).eq('status', 'approved').order('created_at').order('id'))),
    safe(fetchAll(() => sb.from('bounties').select('*').eq('team_id', team).order('id'))),
    safe(fetchAll(() => sb.from('seasons').select('id, year, is_active').eq('team_id', team).order('id'))),
    safe(fetchAll(() => sb.from('points_ledger').select('id, blader_id, season_id, points').eq('team_id', team).order('id'))),
    safe(fetchAll(() => sb.from('blader_trophies').select('*').order('unlocked_at'))),
  ])
  return { hist, bounties, seasons, led, trophies }
}

function build(raw) {
  const byId = a => Object.fromEntries(a.map(x => [x.id, x]))
  return {
    ...raw,
    bl: byId(raw.bladers), tourById: byId(raw.tours), entryById: byId(raw.entries), claimById: byId(raw.claims), bountyById: byId(raw.bounties),
    tiers: Object.fromEntries(raw.tiers.map(t => [t.tier, t])),
    tp: Object.fromEntries(raw.tp.map(r => [r.tier + ':' + r.phase, r.points])),
  }
}

function Team({ m }) {
  const team = m.team_id, me = m.bladers.id, admin = m.role === 'admin'
  const cacheKey = 'fx-data-v2-' + team
  // la scheda aperta resta nell'indirizzo (#taglie, #ranked…): ricaricando la pagina si torna lì
  const [tab, setTabRaw] = useState(() => {
    const k = Object.keys(HASH).find(k => HASH[k] === decodeURIComponent(location.hash.slice(1)))
    return k && (k !== 'admin' || admin) ? k : 'rank'
  })
  // si scorre solo l'area dei contenuti (non la pagina): su iPhone la barra in basso non può più spostarsi
  const scroller = useRef(null)
  const toTop = () => { scroller.current?.scrollTo({ top: 0 }); window.scrollTo({ top: 0 }) }
  const setTab = t => { setTabRaw(t); toTop() }
  useEffect(() => {
    const h = tab === 'rank' ? '' : '#' + HASH[tab]
    if (location.hash !== h) history.replaceState(history.state, '', location.pathname + location.search + h)
  }, [tab])
  // tocco su una notifica con l'app già aperta: si va alla sezione indicata
  useEffect(() => {
    const go = () => {
      const k = Object.keys(HASH).find(k => HASH[k] === decodeURIComponent(location.hash.slice(1)))
      if (k && (k !== 'admin' || admin)) { if (k === 'profile') setPid(me); setTabRaw(k); toTop() }
    }
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [admin, me])
  const [pid, setPid] = useState(me)
  const [seenLocal, setSeenLocal] = useState(() => new Set())   // carte già mostrate in questa sessione
  const cached = useRef(readCache(cacheKey))
  const [d, setD] = useState(() => cached.current ? build(cached.current.raw) : null)
  const [offline, setOffline] = useState(null)   // ora degli ultimi dati, se non si riesce ad aggiornarli
  const [part, setPart] = useState(m.teams.participation_points)
  const [crop, setCrop] = useState(null)   // { b, file } manifesto di un ricercato, oppure { avatar: true, file } foto profilo
  // bustina automatica solo "all'ingresso" (avvio o ritorno nell'app): le carte arrivate mentre si usa l'app mostrano un avviso
  const armed = useRef(true), [autoIds, setAutoIds] = useState(() => new Set()), [packOpen, setPackOpen] = useState(false)
  const seq = useRef(0), lastLoad = useRef(0)   // solo l'ultimo caricamento avviato aggiorna lo schermo

  const load = useCallback(async () => {
    const my = ++seq.current
    lastLoad.current = Date.now()
    try {
      const all = (t, f) => fetchAll(() => f(sb.from(t).select('*')))
      const { data: seasons, error } = await sb.from('seasons').select('id').eq('team_id', team).eq('is_active', true)
      if (error) throw error
      const season = seasons?.[0]?.id ?? '00000000-0000-0000-0000-000000000000'
      staticData ||= await Promise.all([all('ranked_tiers', x => x.order('sort')), all('ranked_tier_points', x => x.order('tier').order('phase'))])
      const [tiers, tp] = staticData
      const [board, bounties, claims, bladers, reqs, led, tours, entries, photos, album, achievements, tro] = await Promise.all([
        all('leaderboard', x => x.eq('team_id', team).order('fox_points', { ascending: false }).order('nickname')),
        all('bounties', x => x.eq('team_id', team).eq('season_id', season).order('id')),
        all('claims', x => x.eq('team_id', team).eq('season_id', season).order('created_at', { ascending: false }).order('id')),
        all('bladers', x => x.order('id')),
        admin ? all('join_requests', x => x.eq('team_id', team).eq('status', 'pending').order('created_at')) : [],
        all('points_ledger', x => x.eq('team_id', team).eq('season_id', season).order('created_at').order('id')),
        all('tournaments', x => x.order('starts_at').order('id')),
        all('tournament_entries', x => x.eq('team_id', team).order('id')),
        loadPhotos(team).catch(() => ({})),   // le foto non devono mai bloccare l'app
        // album: carte di tutte le stagioni (null se il database non ha ancora lo script 14)
        fetchAll(() => sb.from('claims').select('id, status, bounty_id, hunter_id, target_id, card_rarity, card_seen_at, created_at, played_on, tournament_id')
          .eq('team_id', team).eq('status', 'approved').not('card_rarity', 'is', null).order('created_at').order('id')).catch(() => null),
        fetchAll(() => sb.from('album_achievements').select('*').order('unlocked_at')).catch(() => []),
        loadTrophyData(team),
      ])
      if (my !== seq.current) return
      const members = new Set(board.map(r => r.blader_id))
      const avatars = await loadAvatars(bladers.filter(b => members.has(b.id))).catch(() => ({}))
      if (my !== seq.current) return
      const raw = { board, bounties, claims, bladers, reqs, led, tours, entries, photos, avatars, tiers, tp, album, achievements, tro }
      setD(build(raw)); setOffline(null)
      if (armed.current) { armed.current = false; setAutoIds(new Set((album || []).filter(c => c.hunter_id === me && !c.card_seen_at).map(c => c.id))) }
      writeCache(cacheKey, { at: Date.now(), raw })
    } catch (e) {
      if (my !== seq.current) return
      const net = /Failed to fetch|NetworkError|Load failed|network/i.test(e?.message || '')
      if (net && cached.current) setOffline(readCache(cacheKey)?.at || cached.current.at)
      else err(e)
    }
  }, [team, admin, cacheKey])
  useEffect(() => { load() }, [load])

  // aggiornamenti in tempo reale (approvazioni, nuove dichiarazioni…) e al ritorno nell'app
  useEffect(() => {
    let t
    const kick = () => { clearTimeout(t); t = setTimeout(load, 600) }
    const ch = sb.channel('fx-' + team)
    for (const table of ['claims', 'tournament_entries', 'points_ledger', 'bounties', 'blader_photos', 'join_requests'])
      ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: `team_id=eq.${team}` }, kick)
    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'tournaments' }, kick)
    ch.subscribe()
    const vis = () => { if (document.visibilityState === 'visible' && Date.now() - lastLoad.current > 15000) { armed.current = true; load() } }
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('online', load)
    return () => { clearTimeout(t); sb.removeChannel(ch); document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', load) }
  }, [team, load])

  // traguardi sbloccati dall'ultima volta (la prima volta si registrano in silenzio quelli già ottenuti)
  const troKey = 'fx-tro-' + me
  const [troSeen, setTroSeen] = useState(() => { try { return JSON.parse(localStorage.getItem(troKey)) } catch { return null } })
  const troMine = useMemo(() => d?.tro ? unlockedKeys(computeTrophies(trophyData(d), me)) : null, [d, me])
  const saveTroSeen = keys => { setTroSeen(keys); try { localStorage.setItem(troKey, JSON.stringify(keys)) } catch { /* solo comodità */ } }
  useEffect(() => { if (troMine && !troSeen) saveTroSeen(troMine) }, [troMine, troSeen])
  const troNew = troMine && troSeen && !offline ? troMine.filter(k => !troSeen.includes(k)) : []

  if (!d) return <Skeleton />

  const nick = id => d.bl[id]?.nickname || '?'
  // azione sul database; restituisce true se è andata a buon fine
  const act = (fn, args) => once(fn + JSON.stringify(args), async () => {
    const { error } = await sb.rpc(fn, args)
    if (error) { err(error); return false }
    await load(); return true
  })
  const byRank = (a, b) => (d.bl[a.target_id]?.pro_rank ?? 999) - (d.bl[b.target_id]?.pro_rank ?? 999)
  const active = d.bounties.filter(b => b.active).sort(byRank)
  const free = d.board.filter(r => !d.bl[r.blader_id]?.user_id)
  const isMember = id => d.board.some(r => r.blader_id === id)
  // da decidere per un admin: vittorie su esterni, contestate, senza risposta da 3 giorni (escluse quelle in cui è coinvolto)
  const adminClaims = admin ? d.claims.filter(c => (c.status === 'disputed' || (c.status === 'pending' && (!isMember(c.target_id) || Date.now() - new Date(c.created_at) > 3 * 864e5)))
    && c.hunter_id !== me && c.target_id !== me) : []
  const todo = admin ? adminClaims.length + d.entries.filter(e => e.status === 'pending').length + d.reqs.length : 0
  const incoming = d.claims.filter(c => c.status === 'pending' && c.target_id === me)   // "dichiara di averti battuto": tocca a me
  // carte sbloccate e non ancora viste: animazione alla prima apertura (non da offline)
  const unseen = offline ? [] : (d.album || []).filter(c => c.hunter_id === me && c.status === 'approved' && c.card_rarity && !c.card_seen_at && !seenLocal.has(c.id))
  const markSeen = items => {
    setSeenLocal(prev => new Set([...prev, ...items.map(c => c.id)]))
    sb.rpc('album_mark_seen', { p_ids: items.map(c => c.id) }).then(() => {}, () => {})
    setPackOpen(false)
  }

  async function respond(c, accept) {
    if (!accept && !await ask({ title: `${nick(c.hunter_id)} non ti ha battuto?`, text: 'La dichiarazione passa a un admin, che deciderà.', ok: 'Non è vero', danger: true })) return
    if (await act('respond_claim', { p_claim: c.id, p_accept: accept }))
      toast(accept ? `Confermato: ${nick(c.hunter_id)} prende ${c.value_snapshot} pt` : 'Contestazione inviata agli admin', { kind: accept ? 'ok' : '' })
  }
  async function claim(b, tournament) {
    return once('claim' + b.id, async () => {
      const { error } = await sb.from('claims').insert({ bounty_id: b.id, hunter_id: me, tournament_id: tournament })
      if (error) { err(error); return false }
      await load(); return true
    })
  }
  async function revoke(c) {
    const why = await ask({ title: `Revocare la vittoria di ${nick(c.hunter_id)} su ${nick(c.target_id)}?`, text: `I ${c.value_snapshot} punti verranno tolti dalla classifica.`,
      input: { placeholder: 'Motivo (facoltativo)' }, ok: 'Revoca', danger: true })
    if (why !== null && await act('revoke_claim', { p_claim: c.id, p_note: why })) toast('Vittoria revocata')
  }
  async function saveBounty(id, value, isActive, berry) {
    await once('bounty' + id, async () => {
      const upd = { value, active: isActive }
      if ('berry' in (d.bountyById[id] || {})) upd.berry = berry   // solo se il database ha già la colonna (script 15)
      const { error } = await sb.from('bounties').update(upd).eq('id', id)
      if (error) return err(error)
      toast('Taglia salvata', { kind: 'ok' }); await load()
    })
  }
  // dopo l'inquadratura (CropModal): carica il file, lo registra e cancella quello vecchio
  async function uploadPhoto(b, { blob, ext }) {
    await once('photo' + b.target_id, async () => {
      try {
        const path = `${team}/${b.target_id}-${Date.now()}.${ext}`
        const up = await sb.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: blob.type, upsert: false })
        if (up.error) throw up.error
        const { data: old, error } = await sb.rpc('set_blader_photo', { p_team: team, p_blader: b.target_id, p_path: path })
        if (error) { await sb.storage.from(PHOTO_BUCKET).remove([path]); throw error }
        if (old) await sb.storage.from(PHOTO_BUCKET).remove([old])
        setCrop(null); toast('Foto salvata', { kind: 'ok' })
        await load()
      } catch (e) {
        err(/blader_photos|set_blader_photo|Bucket not found/i.test(e?.message || '') ? new Error('Le foto non sono ancora attive: esegui prima lo script foxpoint_07_foto.sql su Supabase') : e)
      }
    })
  }
  async function removePhoto(b) {
    if (!await ask({ title: `Togliere la foto di ${nick(b.target_id)}?`, ok: 'Togli foto', danger: true })) return
    await once('photo' + b.target_id, async () => {
      const { data: old, error } = await sb.rpc('remove_blader_photo', { p_team: team, p_blader: b.target_id })
      if (error) return err(error)
      if (old) await sb.storage.from(PHOTO_BUCKET).remove([old])
      toast('Foto tolta'); await load()
    })
  }
  const openProfile = id => { setPid(id); setTab('profile') }

  // foto profilo: si carica nella cartella personale, poi si registra; la vecchia viene cancellata
  async function uploadAvatar({ blob, ext }) {
    await once('avatar', async () => {
      try {
        const path = `${me}/${Date.now()}.${ext}`
        const up = await sb.storage.from(AVATAR_BUCKET).upload(path, blob, { contentType: blob.type, upsert: false })
        if (up.error) throw up.error
        const { data: old, error } = await sb.rpc('set_avatar', { p_path: path })
        if (error) { await sb.storage.from(AVATAR_BUCKET).remove([path]); throw error }
        if (old) await sb.storage.from(AVATAR_BUCKET).remove([old])
        setCrop(null); toast('Foto profilo aggiornata', { kind: 'ok' }); await load()
      } catch (e) {
        err(/set_avatar|Bucket not found/i.test(e?.message || '') ? new Error('Le foto profilo non sono ancora attive: esegui lo script foxpoint_11_taglie_fox_avatar.sql su Supabase') : e)
      }
    })
  }
  async function removeAvatar() {
    if (!await ask({ title: 'Togliere la foto profilo?', ok: 'Togli', danger: true })) return
    const { data: old, error } = await sb.rpc('set_avatar', { p_path: null })
    if (error) return err(error)
    if (old) await sb.storage.from(AVATAR_BUCKET).remove([old])
    toast('Foto profilo tolta'); await load()
  }

  const tabs = [['rank', 'Classifica', Icon.podium], ['bounty', 'Taglie', Icon.crosshair], ['ranked', 'Ranked', Icon.trophy], ['profile', 'Profilo', Icon.card]]
  const navOn = tab === 'admin' || tab === 'album' ? 'profile' : tab
  return (
    <div className="shell">
    <div className="scroller" ref={scroller}>
    <div className="wrap app">
      <header className="top">
        <img className="logo" src={LOGO} alt={m.teams.name} />
        <h1 className="title">{tab === 'profile' && pid !== me ? nick(pid) : TITLE[tab]}</h1>
      </header>
      {offline && <p className="offline"><Icon.wifiOff width="16" height="16" /> Sei offline · dati delle {new Date(offline).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</p>}

      <main key={tab + (tab === 'profile' ? pid : '')} className="view">
        {tab === 'rank' && <Leaderboard d={d} me={me} nick={nick} openProfile={openProfile} />}
        {tab === 'bounty' && <BountyBoard d={d} me={me} active={active} nick={nick} claim={claim} incoming={incoming} respond={respond} isMember={isMember} />}
        {tab === 'ranked' && <Ranked d={d} team={team} me={me} admin={admin} part={part} nick={nick} act={act} />}
        {tab === 'album' && <AlbumView d={d} who={pid} me={me} nick={nick} back={() => setTab('profile')} />}
        {tab === 'profile' && <Profile id={pid} me={me} d={d} nick={nick} admin={admin} todo={todo} goTab={setTab} back={() => setTab('rank')} part={part} openAlbum={() => setTab('album')}
          onAvatar={file => setCrop({ avatar: true, file })} removeAvatar={removeAvatar} />}
        {tab === 'admin' && <AdminPanel d={d} team={team} nick={nick} act={act} part={part} onPart={setPart} active={active} free={free}
          revoke={revoke} saveBounty={saveBounty} uploadPhoto={(b, file) => setCrop({ b, file })} removePhoto={removePhoto} back={() => setTab('profile')} reload={load} adminClaims={adminClaims} isMember={isMember} me={me} />}
      </main>
    </div>
    </div>

      <nav className="tabbar" aria-label="Sezioni">
        {tabs.map(([k, l, I]) => (
          <button key={k} type="button" className={navOn === k ? 'on' : ''} aria-current={navOn === k ? 'page' : undefined}
            onClick={() => { if (k === 'profile') setPid(me); setTab(k) }}>
            <span className="tab-ic"><I />
              {k === 'profile' && todo > 0 && <em className="dot" aria-label={`${todo} da approvare`}>{todo}</em>}
              {k === 'bounty' && incoming.length > 0 && <em className="dot" aria-label={`${incoming.length} da confermare`}>{incoming.length}</em>}
            </span>{l}
          </button>
        ))}
      </nav>

      {unseen.length > 0 && !packOpen && !unseen.some(c => autoIds.has(c.id)) && (() => {
        const top = unseen.reduce((a, c) => RARITIES.indexOf(c.card_rarity) > RARITIES.indexOf(a.card_rarity) ? c : a)
        return <button className={'newcard r-' + top.card_rarity} onClick={() => setPackOpen(true)}>
          <Warm3D />
          <span className="newcard-pk" aria-hidden="true" />
          <span><b>{unseen.length === 1 ? 'Nuova carta sbloccata' : unseen.length + ' nuove carte sbloccate'}</b><small>Tocca per aprire la bustina</small></span>
          <span className="newcard-go">Apri</span>
        </button>
      })()}
      {unseen.length > 0 && (packOpen || unseen.some(c => autoIds.has(c.id))) && <Suspense fallback={null}><Unlock d={d} items={unseen} nick={nick} onDone={markSeen} onAlbum={() => { setPid(me); setTab('album') }} /></Suspense>}
      {unseen.length === 0 && !packOpen && troNew.length > 0 && (() => {
        // un traguardo a più livelli mostra solo il livello più alto appena raggiunto
        const best = new Map()
        for (const k of troNew) { const [key, lv] = k.split(':'); if (TROPHY[key] && +lv > (best.get(key) || 0)) best.set(key, +lv) }
        const items = [...best].map(([k, lv]) => ({ t: TROPHY[k], lv })).sort((a, z) => z.t.levels[z.lv - 1].t - a.t.levels[a.lv - 1].t)
        const done = () => saveTroSeen([...new Set([...troSeen, ...troMine])])
        return items.length ? <TrophyUnlocked items={items} onClose={done} onShow={() => { done(); setPid(me); setTab('profile'); setTimeout(() => document.querySelector('.tro-sum')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80) }} /> : null
      })()}
      {crop && (crop.avatar
        ? <CropModal file={crop.file} name={nick(me)} ratio={1} title="La tua foto profilo" onCancel={() => setCrop(null)} onSave={uploadAvatar} />
        : <CropModal file={crop.file} name={nick(crop.b.target_id)} onCancel={() => setCrop(null)} onSave={img => uploadPhoto(crop.b, img)} />)}
    </div>
  )
}

function Skeleton() {
  return (
    <div className="wrap app" aria-busy="true" aria-label="Caricamento">
      <header className="top"><img className="logo" src={LOGO} alt="" /><span className="sk" style={{ width: 150, height: 28 }} /></header>
      <div className="sk-podium">{[70, 96, 54].map((h, i) => <span key={i} className="sk" style={{ height: h }} />)}</div>
      {[0, 1, 2, 3].map(i => <span key={i} className="sk sk-row" />)}
    </div>
  )
}
