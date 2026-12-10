import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeTrophies, trophyStats, unlockedKeys, fmtBerry, TROPHIES } from '../src/trophies.js'

let n = 0
const C = (hunter, target, extra = {}) => ({ id: 'c' + ++n, status: 'approved', hunter_id: hunter, target_id: target, season_id: 's2', played_on: '2026-11-10', created_at: `2026-11-10T10:00:${String(n).padStart(2, '0')}Z`, card_rarity: 'rara', category_snapshot: 'rilevante', ...extra })
const E = (who, tid, phase, extra = {}) => ({ id: 'e' + ++n, status: 'approved', blader_id: who, tournament_id: tid, phase, ...extra })
const tours = {
  t1: { id: 't1', starts_at: '2026-11-07T14:00:00Z', city: 'Massa', tier: '320' },
  t2: { id: 't2', starts_at: '2026-11-14T14:00:00Z', city: 'Pisa', tier: 'masters' },
  t3: { id: 't3', starts_at: '2026-11-21T14:00:00Z', city: 'massa ', tier: '480' },
  t4: { id: 't4', starts_at: '2026-12-12T14:00:00Z', city: 'Lucca', tier: '320' },
}
const base = extra => ({ hist: [], bounties: [], seasons: [{ id: 's1', is_active: false }, { id: 's2', is_active: true }], led: [], entries: [], tourById: tours, trophies: [], album: [], ...extra })
const lv = (d, who, k) => computeTrophies(d, who)[k].lv

test('nessun dato: nessun traguardo e nessun errore', () => {
  const r = computeTrophies(base(), 'me')
  assert.equal(Object.keys(r).length, TROPHIES.length)
  assert.ok(Object.values(r).every(x => x.lv === 0))
})

test('cacciatore a livelli e prossima soglia', () => {
  const hist = Array.from({ length: 6 }, (_, i) => C('me', 'x' + i))
  const r = computeTrophies(base({ hist }), 'me').caccia
  assert.equal(r.lv, 2); assert.equal(r.next, 15); assert.equal(r.val, 6)
})

test('contano solo le taglie approvate', () => {
  assert.equal(lv(base({ hist: [C('me', 'a', { status: 'pending' }), C('me', 'b', { status: 'revoked' })] }), 'me', 'caccia'), 0)
})

test('categoria: fotografia alla riscossione, altrimenti quella della taglia', () => {
  const hist = [C('me', 'a', { category_snapshot: null, bounty_id: 'b1' }), C('me', 'b', { category_snapshot: 'superstar' })]
  const d = base({ hist, bounties: [{ id: 'b1', category: 'top10', season_id: 's2', target_id: 'a' }] })
  assert.equal(lv(d, 'me', 'top10'), 1)
  assert.equal(lv(d, 'me', 'colpo'), 1)
})

test('specialista: servono tutte e 5 le categorie', () => {
  const cats = ['top10', 'rilevante', 'capo', 'superstar']
  const d4 = base({ hist: cats.map((c, i) => C('me', 'p' + i, { category_snapshot: c })) })
  assert.equal(computeTrophies(d4, 'me').specialista.val, 4); assert.equal(lv(d4, 'me', 'specialista'), 0)
  d4.hist.push(C('me', 'fox1', { category_snapshot: 'fox' }))
  assert.equal(lv(d4, 'me', 'specialista'), 1)
})

test('doppietta: stessa persona due volte nello stesso giorno non vale', () => {
  assert.equal(lv(base({ hist: [C('me', 'a'), C('me', 'a')] }), 'me', 'doppietta'), 0)
  assert.equal(lv(base({ hist: [C('me', 'a'), C('me', 'b')] }), 'me', 'doppietta'), 1)
})

test('cacciatore seriale e re dei cacciatori (pari merito vale, 1 sola taglia no)', () => {
  const hist = [C('me', 'a', { tournament_id: 't1' }), C('me', 'b', { tournament_id: 't1' }), C('me', 'c', { tournament_id: 't1' }),
    C('lui', 'a', { tournament_id: 't1' }), C('lui', 'b', { tournament_id: 't1' }), C('lui', 'c', { tournament_id: 't1' })]
  const d = base({ hist })
  assert.equal(lv(d, 'me', 'seriale'), 1)
  assert.equal(lv(d, 'me', 'recaccia'), 1); assert.equal(lv(d, 'lui', 'recaccia'), 1)
  assert.equal(lv(base({ hist: [C('solo', 'a', { tournament_id: 't2' })] }), 'solo', 'recaccia'), 0)
  hist.push(C('lui', 'd', { tournament_id: 't1' }))
  assert.equal(lv(d, 'me', 'recaccia'), 0, 'superato')
})

test('ossessione: 2, 3 e 5 sulla stessa persona', () => {
  const d = base({ hist: Array.from({ length: 5 }, () => C('me', 'vittima')) })
  assert.equal(lv(d, 'me', 'ossessione'), 3)
})

test('il giro della taglia richiede l\'ordine giusto; sangue per sangue no ma vuole la stessa stagione', () => {
  const prima = C('lui', 'me', { played_on: '2026-10-01', season_id: 's1' }), dopo = C('me', 'lui', { played_on: '2026-11-01' })
  const d = base({ hist: [prima, dopo] })
  assert.equal(lv(d, 'me', 'giro'), 1); assert.equal(lv(d, 'lui', 'giro'), 0)
  assert.equal(lv(d, 'me', 'sangue'), 0, 'stagioni diverse')
  prima.season_id = 's2'
  assert.equal(lv(d, 'me', 'sangue'), 1); assert.equal(lv(d, 'lui', 'sangue'), 1)
})

test('Berry: taglia pesante e somma per Miliardario (senza Berry non conta)', () => {
  const d = base({ hist: [C('me', 'a', { berry_snapshot: 1.2e9 }), C('me', 'b', { berry_snapshot: 3e9 }), C('me', 'c')] })
  const r = computeTrophies(d, 'me')
  assert.equal(r.pesante.lv, 1); assert.equal(r.miliardario.val, 4.2e9); assert.equal(r.miliardario.lv, 0); assert.equal(r.miliardario.next, 5e9)
  d.hist.push(C('me', 'd', { berry_snapshot: 0.8e9 }))
  assert.equal(lv(d, 'me', 'miliardario'), 1)
})

test('ranked: presenze, podi, vittorie, tripla corona per anno, grande palco, viaggiatore', () => {
  const entries = [E('me', 't1', 'winner'), E('me', 't2', 'winner'), E('me', 't3', 'sf'), E('me', 't4', 'winner'), E('me', 'tX', 'groups', { status: 'registered' })]
  const r = computeTrophies(base({ entries }), 'me')
  assert.equal(r.presenze.lv, 1); assert.equal(r.presenze.val, 4)
  assert.equal(r.podio.val, 4); assert.equal(r.campione.lv, 2)
  assert.equal(r.tripla.lv, 1, 'tre vittorie nel 2026')
  assert.equal(r.palco.lv, 1)
  assert.equal(r.viaggiatore.val, 3, 'Massa e "massa " sono la stessa città')
})

test('presenza fissa: 3 settimane consecutive', () => {
  assert.equal(lv(base({ entries: [E('me', 't1', 'groups'), E('me', 't2', 'groups'), E('me', 't3', 'groups')] }), 'me', 'fissa'), 1)
  assert.equal(lv(base({ entries: [E('me', 't1', 'groups'), E('me', 't3', 'groups'), E('me', 't4', 'groups')] }), 'me', 'fissa'), 0)
})

test('weekend perfetto: podio e taglia nella stessa ranked', () => {
  const d = base({ entries: [E('me', 't1', 'final')], hist: [C('me', 'a', { tournament_id: 't2' })] })
  assert.equal(lv(d, 'me', 'weekend'), 0)
  d.hist.push(C('me', 'b', { tournament_id: 't1' }))
  assert.equal(lv(d, 'me', 'weekend'), 1)
})

test('classifica PBI e set dell\'album: dai traguardi registrati nel database', () => {
  const d = base({ trophies: [{ blader_id: 'me', key: 'pbi50' }, { blader_id: 'me', key: 'pbi20' }, { blader_id: 'altro', key: 'pbi1' }],
    album: [{ blader_id: 'me', key: 'set_fox' }, { blader_id: 'me', key: 'pantheon' }] })
  const r = computeTrophies(d, 'me')
  assert.equal(r.scalata.lv, 2); assert.equal(r.set.lv, 1); assert.equal(r.pantheon.lv, 1)
})

test('album: poker su persone diverse, potere assoluto, album stagionale', () => {
  const hist = [C('me', 'a'), C('me', 'a'), C('me', 'b'), C('me', 'c')]
  assert.equal(lv(base({ hist }), 'me', 'poker'), 0)
  hist.push(C('me', 'd'))
  assert.equal(lv(base({ hist }), 'me', 'poker'), 1)
  const capi = Array.from({ length: 5 }, (_, i) => C('me', 'capo' + i, { category_snapshot: 'capo', season_id: 's' + (i % 2) }))
  assert.equal(lv(base({ hist: capi }), 'me', 'potere'), 1)
  assert.equal(computeTrophies(base({ hist: capi }), 'me').stagionale.val, 3)
})

test('stagione: re della tana e podio solo per stagioni chiuse; primo sangue', () => {
  const led = [{ blader_id: 'me', season_id: 's1', points: 50 }, { blader_id: 'lui', season_id: 's1', points: 80 },
    { blader_id: 'me', season_id: 's2', points: 999 }]
  const d = base({ led })
  assert.equal(lv(d, 'me', 'retana'), 0, 'la stagione in corso non conta')
  assert.equal(lv(d, 'me', 'podiotana'), 1); assert.equal(lv(d, 'lui', 'retana'), 1)
  const fb = base({ hist: [C('lui', 'a', { played_on: '2026-02-01' }), C('me', 'b', { played_on: '2026-01-15' })] })
  assert.equal(lv(fb, 'me', 'primosangue'), 1); assert.equal(lv(fb, 'lui', 'primosangue'), 0)
})

test('intoccabile: taglia Fox attiva per tutta una stagione chiusa e nessuna riscossione', () => {
  const bounties = [{ id: 'bf', season_id: 's1', target_id: 'me', category: 'fox', active: true }]
  assert.equal(lv(base({ bounties }), 'me', 'intoccabile'), 1)
  assert.equal(lv(base({ bounties, hist: [C('lui', 'me', { season_id: 's1' })] }), 'me', 'intoccabile'), 0)
  assert.equal(lv(base({ bounties: [{ ...bounties[0], season_id: 's2' }] }), 'me', 'intoccabile'), 0, 'stagione ancora aperta')
})

test('segreti con le posizioni PBI fotografate', () => {
  const d = base({ hist: [C('me', 'top', { target_rank_snapshot: 1, hunter_rank_snapshot: 80 }), C('lui', 'me', { target_rank_snapshot: 9 })] })
  const r = computeTrophies(d, 'me')
  assert.equal(r.usurpatore.lv, 1); assert.equal(r.ammazzadraghi.lv, 1); assert.equal(r.recaduto.lv, 1)
  const senza = base({ hist: [C('me', 'top', { target_rank_snapshot: 5 })] })
  assert.equal(lv(senza, 'me', 'ammazzadraghi'), 0, 'senza la mia posizione non si può dire')
})

test('statistiche del team e chiavi sbloccate', () => {
  const d = base({ hist: [C('me', 'a'), C('lui', 'b'), C('lui', 'c')] })
  const s = trophyStats(d, ['me', 'lui', 'terzo'])
  assert.deepEqual(s.caccia, [2, 0, 0, 0])
  assert.ok(unlockedKeys(computeTrophies(d, 'me')).includes('caccia:1'))
  assert.equal(fmtBerry(1.5e9), '1,5 mld'); assert.equal(fmtBerry(300e6), '300 mln')
})
