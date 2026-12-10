// Traguardi: definizioni e calcolo. Funzioni pure (niente rete né React), così sono collaudabili.
//
// Ogni traguardo ha uno o più livelli; il livello raggiunto si ricava dai dati già approvati
// (taglie e ranked di tutte le stagioni), quindi resta per sempre e sparisce solo se un admin revoca.
// Eccezioni: i traguardi della classifica PBI e quelli dell'album sono registrati dal database.
//
// Colore del livello = rarità delle carte: 1 rara, 2 epica, 3 leggendaria, 4 mitica.

export const FAMILIES = [
  ['taglie', 'Taglie'], ['ranked', 'Ranked'], ['pbi', 'Classifica PBI'], ['album', 'Album'], ['tana', 'Stagione'], ['segreti', 'Segreti'],
]
export const TIER_NAME = ['', 'rara', 'epica', 'leggendaria', 'mitica']

const PODIUM = ['winner', 'final', 'sf']
const CATS = ['top10', 'rilevante', 'capo', 'superstar', 'fox']
const L = (at, n, t) => ({ at, n, t })
const one = (n, t) => [L(1, n, t)]
const max = it => { let m = 0; for (const v of it) if (v > m) m = v; return m }
const countBy = (list, f) => { const m = new Map(); for (const x of list) { const k = f(x); if (k != null) m.set(k, (m.get(k) || 0) + 1) } return m }
const order = c => (c.played_on || '') + (c.created_at || '')
const romeDay = iso => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' })
const week = day => Math.floor((Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) - Date.UTC(1970, 0, 5)) / 6048e5)

export function fmtBerry(n) {
  if (n == null) return '–'
  const f = (v, d) => v.toLocaleString('it-IT', { maximumFractionDigits: d })
  if (n >= 1e9) return f(n / 1e9, 2) + ' mld'
  if (n >= 1e6) return f(n / 1e6, 1) + ' mln'
  return f(n, 0)
}

// d: { hist, bounties, seasons, led, entries, tourById, bl, trophies, album, members }
export const TROPHIES = [
  // ---------- TAGLIE ----------
  { k: 'caccia', u: ['taglia', 'taglie'], f: 'taglie', g: 'reticle', d: 'Taglie riscosse',
    levels: [L(1, 'Prima taglia', 1), L(5, 'Cacciatore', 2), L(15, 'Cacciatore esperto', 3), L(30, 'Leggenda della caccia', 4)],
    val: x => x.W.length },
  { k: 'top10', u: ['taglia', 'taglie'], f: 'taglie', g: 'crown10', d: 'Taglie su blader della Top 10',
    levels: [L(1, 'Cacciatore di Top 10', 2), L(3, 'Terrore della Top 10', 3)],
    val: x => x.W.filter(c => x.cat(c) === 'top10').length },
  { k: 'colpo', f: 'taglie', g: 'burst', d: 'Riscuoti una taglia su un Team leader o una Superstar',
    levels: one('Colpo grosso', 2), val: x => +x.W.some(c => ['capo', 'superstar'].includes(x.cat(c))) },
  { k: 'doppietta', f: 'taglie', g: 'double', d: 'Due taglie nello stesso giorno, su persone diverse',
    levels: one('Doppietta', 1),
    val: x => +[...groupSets(x.W, c => c.played_on, c => c.target_id).values()].some(s => s.size >= 2) },
  { k: 'seriale', f: 'taglie', g: 'tally', d: 'Tre taglie nella stessa ranked',
    levels: one('Cacciatore seriale', 3), max: 3, val: x => max(countBy(x.W, c => c.tournament_id).values()) },
  { k: 'recaccia', f: 'taglie', g: 'reticleCrown', d: 'In una ranked riscuoti più taglie di tutti gli altri Lake Fox (almeno 2)',
    levels: one('Re dei cacciatori', 3), val: x => +kingOfHunt(x) },
  { k: 'specialista', f: 'taglie', g: 'penta', d: 'Almeno una taglia per ogni categoria: Top 10, Rilevanti, Team leader, Superstar, Fox',
    levels: one('Specialista', 3), max: CATS.length, val: x => new Set(x.W.map(x.cat).filter(Boolean)).size },
  { k: 'ossessione', u: ['taglia', 'taglie'], f: 'taglie', g: 'eye', d: 'Taglie riscosse sulla stessa persona',
    levels: [L(2, 'Rivincita', 1), L(3, 'Predatore seriale', 2), L(5, 'Ossessione', 3)], val: x => max(countBy(x.W, c => c.target_id).values()) },
  { k: 'giro', f: 'taglie', g: 'swap', d: 'Riscuoti la taglia di chi in passato aveva riscosso la tua',
    levels: one('Il giro della taglia', 2),
    val: x => +x.W.some(c => x.Lost.some(o => o.hunter_id === c.target_id && order(o) < order(c))) },
  { k: 'pesante', f: 'taglie', g: 'weight', d: 'Riscuoti una taglia da almeno 1 miliardo di Berry',
    levels: one('Taglia pesante', 3), val: x => +x.W.some(c => (c.berry_snapshot || 0) >= 1e9) },
  { k: 'miliardario', f: 'taglie', g: 'coins', d: 'Somma dei Berry delle taglie riscosse', berry: true,
    levels: one('Miliardario', 4), max: 5e9, val: x => x.W.reduce((s, c) => s + (c.berry_snapshot || 0), 0) },

  // ---------- RANKED ----------
  { k: 'presenze', u: ['ranked', 'ranked'], f: 'ranked', g: 'ticket', d: 'Ranked giocate',
    levels: [L(1, 'Debutto', 1), L(5, 'Habitué', 2), L(10, 'Colonna', 3), L(25, 'Veterano', 4)], val: x => x.R.length },
  { k: 'podio', u: ['podio', 'podi'], f: 'ranked', g: 'podium', d: 'Ranked chiuse almeno in semifinale',
    levels: [L(1, 'Sul podio', 2), L(5, 'Podio fisso', 3), L(10, 'Padrone del podio', 4)],
    val: x => x.R.filter(e => PODIUM.includes(e.phase)).length },
  { k: 'finali', f: 'ranked', g: 'flag', d: 'Raggiungi 3 finali ranked',
    levels: one('Finalista abituale', 3), max: 3, val: x => x.R.filter(e => ['final', 'winner'].includes(e.phase)).length },
  { k: 'campione', u: ['vittoria', 'vittorie'], f: 'ranked', g: 'cup', d: 'Ranked vinte',
    levels: [L(1, 'Campione', 3), L(3, 'Campione seriale', 4)], val: x => x.R.filter(e => e.phase === 'winner').length },
  { k: 'tripla', f: 'ranked', g: 'crown3', d: 'Vinci 3 ranked nella stessa stagione',
    levels: one('Tripla corona', 4), max: 3,
    val: x => max(countBy(x.R.filter(e => e.phase === 'winner'), e => x.tour(e)?.starts_at && romeDay(x.tour(e).starts_at).slice(0, 4)).values()) },
  { k: 'palco', f: 'ranked', g: 'spot', d: 'Gioca un Masters o un Grande Slam',
    levels: one('Grande palco', 2), val: x => +x.R.some(e => ['masters', 'slam'].includes(x.tour(e)?.tier)) },
  { k: 'weekend', f: 'ranked', g: 'starCheck', d: 'Nella stessa ranked arrivi almeno in semifinale e riscuoti una taglia',
    levels: one('Weekend perfetto', 3),
    val: x => +x.R.some(e => PODIUM.includes(e.phase) && x.W.some(c => c.tournament_id === e.tournament_id)) },
  { k: 'viaggiatore', f: 'ranked', g: 'pin', d: 'Gioca ranked in 5 città diverse',
    levels: one('Viaggiatore', 2), max: 5,
    val: x => new Set(x.R.map(e => (x.tour(e)?.city || '').trim().toLowerCase()).filter(Boolean)).size },
  { k: 'fissa', f: 'ranked', g: 'calendar', d: 'Gioca ranked in 3 settimane di fila',
    levels: one('Presenza fissa', 2), max: 3, val: x => streak(x.R.map(e => x.tour(e)?.starts_at).filter(Boolean).map(t => week(romeDay(t)))) },

  // ---------- CLASSIFICA PBI (registrati dal database, restano anche se poi si scende) ----------
  { k: 'scalata', f: 'pbi', g: 'mountain', d: 'Posizione raggiunta nella classifica Pro Bladers',
    levels: [L(1, 'Top 50', 1), L(2, 'Top 20', 2), L(3, 'Élite · Top 10', 3), L(4, 'Top 5', 3), L(5, 'Sul tetto d\'Italia', 4)],
    label: ['50', '20', '10', '5', '1'],
    val: x => ['pbi50', 'pbi20', 'pbi10', 'pbi5', 'pbi1'].filter(k => x.saved.has(k)).length },

  // ---------- ALBUM ----------
  { k: 'collezione', u: ['blader', 'blader'], f: 'album', g: 'cards', d: 'Carte di blader diversi nell\'album',
    levels: [L(1, 'Prima carta', 1), L(10, 'Collezionista', 2), L(25, 'Grande collezionista', 3), L(50, 'Archivista', 4)],
    val: x => new Set(x.cards.map(c => c.target_id)).size },
  { k: 'poker', f: 'album', g: 'four', d: 'Carte della stessa rarità di 4 blader diversi',
    levels: one('Poker', 1), max: 4, val: x => max([...groupSets(x.cards, c => c.card_rarity, c => c.target_id).values()].map(s => s.size)) },
  { k: 'mitologia', u: ['carta mitica', 'carte mitiche'], f: 'album', g: 'wings', d: 'Carte mitiche nell\'album',
    levels: [L(1, 'Mitica!', 3), L(5, 'Mitologia', 4)], val: x => x.cards.filter(c => c.card_rarity === 'mitica').length },
  { k: 'potere', f: 'album', g: 'shieldStar', d: 'Carte di 5 Team leader diversi',
    levels: one('Potere assoluto', 2), max: 5, val: x => new Set(x.cards.filter(c => x.cat(c) === 'capo').map(c => c.target_id)).size },
  { k: 'stagionale', f: 'album', g: 'leaf', d: '10 carte nella stessa stagione',
    levels: one('Album stagionale', 2), max: 10, val: x => max(countBy(x.cards, c => c.season_id).values()) },
  { k: 'set', u: ['set', 'set'], f: 'album', g: 'grid', d: 'Set completi: tutti i ricercati di una categoria nell\'album',
    levels: [L(1, 'Set completo', 2), L(3, 'Tre set', 3), L(5, 'Tutti i set', 4)],
    val: x => CATS.filter(c => x.saved.has('set_' + c)).length },
  { k: 'espansioni', f: 'album', g: 'fan', d: 'La stessa persona in 3 rarità diverse',
    levels: one('Espansioni', 2), val: x => +x.saved.has('espansioni') },
  { k: 'pantheon', f: 'album', g: 'temple', d: 'Una carta mitica di ognuno dei mitici di oggi',
    levels: one('Pantheon', 4), val: x => +x.saved.has('pantheon') },

  // ---------- STAGIONE ----------
  { k: 'retana', f: 'tana', g: 'foxCrown', d: 'Chiudi una stagione al 1° posto della classifica Fox Point',
    levels: one('Re della tana', 4), val: x => +x.final.some(s => s.pos === 1) },
  { k: 'podiotana', f: 'tana', g: 'laurel', d: 'Chiudi una stagione tra i primi 3 della classifica Fox Point',
    levels: one('Podio della tana', 3), val: x => +x.final.some(s => s.pos <= 3) },
  { k: 'intoccabile', f: 'tana', g: 'shieldCheck', d: 'Hai una taglia Fox e per un\'intera stagione nessuno la riscuote',
    levels: one('Intoccabile', 3), val: x => +untouchable(x) },
  { k: 'primosangue', f: 'tana', g: 'drop', d: 'La prima taglia riscossa della stagione da tutto il team',
    levels: one('Primo sangue', 2), val: x => +firstBlood(x) },

  // ---------- SEGRETI (nascosti finché non si sbloccano) ----------
  { k: 'sangue', f: 'segreti', g: 'swords', secret: true, d: 'Tu e un altro blader vi riscuotete la taglia a vicenda nella stessa stagione',
    levels: one('Sangue per sangue', 3), val: x => +x.W.some(c => x.Lost.some(o => o.hunter_id === c.target_id && o.season_id === c.season_id)) },
  { k: 'usurpatore', f: 'segreti', g: 'crownTilt', secret: true, d: 'Riscuoti la taglia del 1° della classifica Pro Bladers',
    levels: one('Usurpatore', 4), val: x => +x.W.some(c => c.target_rank_snapshot === 1) },
  { k: 'ammazzadraghi', f: 'segreti', g: 'claw', secret: true, d: 'Batti un blader che sta almeno 50 posizioni sopra di te nella classifica PBI',
    levels: one('Ammazzadraghi', 3),
    val: x => +x.W.some(c => c.target_rank_snapshot && c.hunter_rank_snapshot && c.hunter_rank_snapshot - c.target_rank_snapshot >= 50) },
  { k: 'recaduto', f: 'segreti', g: 'crownCrack', secret: true, d: 'Qualcuno riscuote la tua taglia mentre sei nella Top 10 PBI',
    levels: one('Il re è caduto', 2), val: x => +x.Lost.some(c => c.target_rank_snapshot && c.target_rank_snapshot <= 10) },
]
export const TROPHY = Object.fromEntries(TROPHIES.map(t => [t.k, t]))

function groupSets(list, key, item) {
  const m = new Map()
  for (const x of list) { const k = key(x); if (k == null) continue; if (!m.has(k)) m.set(k, new Set()); m.get(k).add(item(x)) }
  return m
}
function streak(weeks) {
  const s = [...new Set(weeks)].sort((a, b) => a - b)
  let best = 0, run = 0
  s.forEach((w, i) => { run = i && w === s[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run) })
  return best
}
function kingOfHunt(x) {
  const mine = countBy(x.W, c => c.tournament_id)
  for (const [t, n] of mine) {
    if (n < 2) continue
    const all = countBy(x.all.filter(c => c.tournament_id === t), c => c.hunter_id)
    if (max(all.values()) <= n) return true
  }
  return false
}
function untouchable(x) {
  return x.closed.some(s => x.bounties.some(b => b.season_id === s.id && b.target_id === x.who && b.category === 'fox' && b.active)
    && !x.Lost.some(c => c.season_id === s.id))
}
function firstBlood(x) {
  const first = new Map()
  for (const c of x.all) { const f = first.get(c.season_id); if (!f || order(c) < order(f)) first.set(c.season_id, c) }
  return [...first.values()].some(c => c.hunter_id === x.who)
}

// classifica finale delle stagioni chiuse (con i pari merito), per un blader
function finals(d, who) {
  const out = []
  for (const s of (d.seasons || []).filter(s => !s.is_active)) {
    const tot = new Map()
    for (const l of d.led || []) if (l.season_id === s.id) tot.set(l.blader_id, (tot.get(l.blader_id) || 0) + l.points)
    const mine = tot.get(who)
    if (!mine || mine <= 0) continue
    out.push({ season: s.id, pos: 1 + [...tot.values()].filter(v => v > mine).length })
  }
  return out
}

// contesto dei dati di un blader (si costruisce una volta e serve a tutti i traguardi)
function context(d, who) {
  const all = (d.hist || []).filter(c => c.status === 'approved')
  const bById = new Map((d.bounties || []).map(b => [b.id, b]))
  return {
    who, all, bounties: d.bounties || [],
    W: all.filter(c => c.hunter_id === who), Lost: all.filter(c => c.target_id === who),
    cards: all.filter(c => c.hunter_id === who && c.card_rarity),
    R: (d.entries || []).filter(e => e.blader_id === who && e.status === 'approved'),
    tour: e => d.tourById?.[e.tournament_id],
    cat: c => c.category_snapshot || bById.get(c.bounty_id)?.category,
    saved: new Set([...(d.trophies || []), ...(d.album || [])].filter(t => t.blader_id === who).map(t => t.key)),
    closed: (d.seasons || []).filter(s => !s.is_active),
    final: finals(d, who),
  }
}

// risultato: { [chiave]: { lv: livelli raggiunti, val: valore attuale, next: prossima soglia o null } }
export function computeTrophies(d, who) {
  const x = context(d, who), out = {}
  for (const t of TROPHIES) {
    let v = 0
    try { v = t.val(x) || 0 } catch { v = 0 }
    const lv = t.levels.filter(l => v >= (t.levels.length === 1 && t.max ? t.max : l.at)).length
    const next = lv < t.levels.length ? (t.levels.length === 1 && t.max ? t.max : t.levels[lv].at) : null
    out[t.k] = { lv, val: v, next }
  }
  return out
}

// quanti membri hanno almeno il livello indicato di ogni traguardo
export function trophyStats(d, members) {
  const per = members.map(id => computeTrophies(d, id)), stats = {}
  for (const t of TROPHIES) stats[t.k] = t.levels.map((_, i) => per.filter(p => p[t.k].lv > i).length)
  return stats
}

// chiavi "traguardo:livello" sbloccate, per capire cosa c'è di nuovo dall'ultima apertura
export const unlockedKeys = res => Object.entries(res).flatMap(([k, r]) => Array.from({ length: r.lv }, (_, i) => `${k}:${i + 1}`))
