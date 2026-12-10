import { useId } from 'react'

// Icone dei traguardi: la FORMA dice la famiglia, il SIMBOLO dice il traguardo, il COLORE dice il livello
// (stessi colori delle rarità delle carte). Tutto SVG: leggero, nitido a ogni dimensione.
//   taglie  manifesto WANTED con il bordo strappato    ranked  scudo
//   pbi     esagono                                       album   due carte
//   tana    medaglia con corona (stagione Fox Point)      segreti rombo, "?" finché non si sblocca

export const TIER_COLOR = ['#5E5670', '#C8C6CE', '#B98CFF', '#F2C14E', '#FF8AD8']

const FRAME = {
  taglie: <path d="M13 6h38a2 2 0 0 1 2 2v44l-4.3 3.2-4.4-3-4.3 3-4.4-3-4.3 3-4.3-3-4.4 3-4.3-3-4.4 3L11 52V8a2 2 0 0 1 2-2z" />,
  ranked: <path d="M32 4l22 8v17c0 15-9.5 25.5-22 31C19.5 54.5 10 44 10 29V12z" />,
  pbi: <path d="M32 4l24 13.5v29L32 60 8 46.5v-29z" />,
  album: <><rect x="12" y="9" width="34" height="46" rx="5" transform="rotate(-10 32 32)" opacity=".55" /><rect x="16" y="8" width="34" height="47" rx="5" transform="rotate(5 32 32)" /></>,
  tana: <><circle cx="32" cy="36" r="22" /><path d="M21 15l-1.5-9 7 4.5L32 3l5.5 7.5 7-4.5L43 15z" /></>,
  segreti: <path d="M32 4L60 32 32 60 4 32z" />,
}
// decorazioni sopra la cornice (stesso colore del bordo)
const DECOR = {
  taglie: <path d="M17 13h30" strokeWidth="2" opacity=".7" />,
  tana: <circle cx="32" cy="36" r="17.5" strokeWidth="1" opacity=".45" fill="none" />,
}

const S = { fill: 'none' }   // tratti
const F = { stroke: 'none' } // pieni
const checker = Array.from({ length: 12 }, (_, i) => ((i % 4) + Math.floor(i / 4)) % 2 ? null
  : <rect key={i} x={5 + (i % 4) * 4} y={3 + Math.floor(i / 4) * 3.7} width="4" height="3.7" style={F} />)
const fan = (n, spread, w, h) => Array.from({ length: n }, (_, i) => {
  const a = (i - (n - 1) / 2) * spread
  return <rect key={i} x={13 - w / 2} y={24 - h - 2} width={w} height={h} rx="1.6" transform={`rotate(${a} 13 24)`} fill="var(--tf)" />
})
const crown = d => <path d={d} strokeLinejoin="round" />

// simboli in un riquadro 26×26 (centrati nella cornice)
const GLYPH = {
  reticle: <><circle cx="13" cy="13" r="8" style={S} /><path d="M13 1v5M13 20v5M1 13h5M20 13h5" /><circle cx="13" cy="13" r="1.8" style={F} /></>,
  crown10: <>{crown('M3 10l5 4 5-7 5 7 5-4-2 8H5z')}<text x="13" y="25.5" textAnchor="middle" fontSize="8.5" fontWeight="800" style={F}>10</text></>,
  burst: <path d="M13 1l2.6 6.4L22 4.5l-2.9 6.3L25 13l-5.9 2.2L22 21.5l-6.4-2.9L13 25l-2.6-6.4L4 21.5l2.9-6.3L1 13l5.9-2.2L4 4.5l6.4 2.9z" strokeLinejoin="round" style={S} />,
  double: <><circle cx="9" cy="13" r="6.5" style={S} /><circle cx="17" cy="13" r="6.5" style={S} /><circle cx="9" cy="13" r="1.5" style={F} /><circle cx="17" cy="13" r="1.5" style={F} /></>,
  tally: <><path d="M6 4v18M12 4v18M18 4v18" /><path d="M2 19L23 7" opacity=".9" /></>,
  reticleCrown: <><circle cx="13" cy="17" r="6.5" style={S} /><path d="M13 8.5v3M13 22.5v3M4.5 17h3M18.5 17h3" /><circle cx="13" cy="17" r="1.5" style={F} />{crown('M7 7l2.8 2 3.2-4.5L16.2 9 19 7l-1 3.5H8z')}</>,
  penta: <><path d="M13 3l9.5 6.9-3.6 11.2H7.1L3.5 9.9z" strokeLinejoin="round" style={S} />{[[13, 3], [22.5, 9.9], [18.9, 21.1], [7.1, 21.1], [3.5, 9.9]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.3" style={F} />)}</>,
  eye: <><path d="M1 13c4-6 8-8.5 12-8.5S21 7 25 13c-4 6-8 8.5-12 8.5S5 19 1 13z" style={S} /><circle cx="13" cy="13" r="4" style={S} /><circle cx="13" cy="13" r="1.6" style={F} /></>,
  swap: <><path d="M3 9h17M15.5 4.5L20 9l-4.5 4.5" style={S} /><path d="M23 17H6M10.5 12.5L6 17l4.5 4.5" style={S} /></>,
  weight: <><path d="M9 10a4 4 0 0 1 8 0" style={S} /><path d="M6.5 10h13l3.5 14H3z" strokeLinejoin="round" style={S} /><text x="13" y="21" textAnchor="middle" fontSize="8" fontWeight="800" style={F}>1B</text></>,
  coins: <><ellipse cx="13" cy="6.5" rx="8" ry="3" style={S} /><path d="M5 6.5v5c0 1.7 3.6 3 8 3s8-1.3 8-3v-5M5 11.5v5c0 1.7 3.6 3 8 3s8-1.3 8-3v-5M5 16.5v4c0 1.7 3.6 3 8 3s8-1.3 8-3v-4" style={S} /></>,
  ticket: <><path d="M2 7h22v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4z" strokeLinejoin="round" style={S} /><path d="M17 8v10" strokeDasharray="2 2" /></>,
  podium: <><path d="M2 24v-8h7.5v8M9.5 24V8h7v16M16.5 24v-11H24v11M1 24h24" strokeLinejoin="round" style={S} /><path d="M13 3.5l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z" style={F} /></>,
  flag: <><path d="M5 25V2" /><path d="M5 3h16v11H5" style={S} />{checker}</>,
  cup: <><path d="M8 3h10v7a5 5 0 0 1-10 0z" style={S} /><path d="M8 5H4.5a3.5 3.5 0 0 0 4 5.5M18 5h3.5a3.5 3.5 0 0 1-4 5.5M13 15v5M8.5 24h9M10 20.5h6" style={S} /></>,
  crown3: <>{crown('M2 8l6 5 5-8 5 8 6-5-2.5 13h-17z')}{[7.5, 13, 18.5].map(x => <circle key={x} cx={x} cy="17" r="1.7" style={F} />)}<path d="M5 24h16" /></>,
  spot: <><path d="M13 2.5l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6-4.5-4.2 6.1-.8z" strokeLinejoin="round" style={S} /><path d="M2 25l2.5-3.5h17L24 25" strokeLinejoin="round" style={S} /></>,
  starCheck: <><path d="M13 1.5l3 3.2 4.3-.6.6 4.3 3.6 2.6-2 3.9 1 4.2-4.2 1-2.4 3.6L13 21.6 9.1 23.7l-2.4-3.6-4.2-1 1-4.2-2-3.9 3.6-2.6.6-4.3 4.3.6z" strokeLinejoin="round" style={S} /><path d="M8.5 12.5l3 3L17.5 9" style={S} /></>,
  pin: <><path d="M15 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" style={S} /><circle cx="15" cy="9" r="2.6" style={S} /><path d="M2 24c3 0 4-3 7-3s3 2 5 2" strokeDasharray="2 2.2" style={S} /></>,
  calendar: <><rect x="3" y="5" width="20" height="18" rx="2.5" style={S} /><path d="M3 10.5h20M8.5 2.5v5M17.5 2.5v5" /><rect x="6" y="14" width="3.6" height="3.6" rx=".8" style={F} /><rect x="11.2" y="14" width="3.6" height="3.6" rx=".8" style={F} /><rect x="16.4" y="14" width="3.6" height="3.6" rx=".8" style={F} /></>,
  mountain: <><path d="M1 23l8-12 5 6.5 3.5-4.5L25 23z" strokeLinejoin="round" style={S} /><path d="M17.5 13V3.5h5.5l-1.6 2.2L23 8h-5.5" strokeLinejoin="round" style={S} /></>,
  cards: <><rect x="3.5" y="6" width="13" height="18" rx="2" style={S} opacity=".6" /><rect x="9.5" y="2" width="13" height="18" rx="2" fill="var(--tf)" /></>,
  four: <>{fan(4, 15, 8, 13)}</>,
  wings: <><path d="M12 19C9 13 5 10 1 10c1.5 3 3.5 4.3 6.5 4.5-2 .8-3 2-3.5 4 3.4.6 5.8.3 8-1.5M14 19c3-6 7-9 11-9-1.5 3-3.5 4.3-6.5 4.5 2 .8 3 2 3.5 4-3.4.6-5.8.3-8-1.5" strokeLinejoin="round" style={S} /><path d="M13 13l2 3-2 3-2-3z" style={F} /></>,
  shieldStar: <><path d="M13 2l9 3.5v7c0 6-4 10-9 12-5-2-9-6-9-12v-7z" strokeLinejoin="round" style={S} /><path d="M13 8l1.5 3 3.3.4-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.4z" style={F} /></>,
  leaf: <><path d="M4 22C4 10 11 4 23 3c0 11-7 19-19 19z" strokeLinejoin="round" style={S} /><path d="M4 22L16 10" /></>,
  grid: <>{[[3, 3], [14, 3], [3, 14], [14, 14]].map(([x, y]) => <rect key={x + '' + y} x={x} y={y} width="9" height="9" rx="1.6" fill="var(--tf)" />)}</>,
  fan: <>{[0, 1, 2].map(i => <rect key={i} x={3 + i * 4.5} y={2 + i * 2.5} width="11" height="15.5" rx="1.8" fill="var(--tf)" opacity={0.45 + i * 0.27} />)}</>,
  temple: <><path d="M2 9l11-6 11 6z" strokeLinejoin="round" style={S} /><path d="M6 11v9M10.5 11v9M15.5 11v9M20 11v9M3 21.5h20M1.5 24.5h23" /></>,
  foxCrown: <><path d="M3 4l6 6h8l6-6v10c0 6-4.5 10.5-10 10.5S3 20 3 14z" strokeLinejoin="round" style={S} /><path d="M8 15l3 1.5M18 15l-3 1.5" /><circle cx="13" cy="20.5" r="1.4" style={F} /></>,
  laurel: <><path d="M9 24C3.5 20 2 13 5 5M17 24c5.5-4 7-11 4-19" style={S} />{[[4.3, 9, -40], [3.8, 14, -15], [5.5, 19, 15], [21.7, 9, 40], [22.2, 14, 15], [20.5, 19, -15]].map(([x, y, a], i) => <ellipse key={i} cx={x} cy={y} rx="1.6" ry="3" transform={`rotate(${a} ${x} ${y})`} style={F} />)}<text x="13" y="18" textAnchor="middle" fontSize="11" fontWeight="800" style={F}>3</text></>,
  shieldCheck: <><path d="M13 2l9.5 3.5v7.5c0 6-4.2 10-9.5 12-5.3-2-9.5-6-9.5-12V5.5z" strokeLinejoin="round" style={S} /><path d="M8.5 13l3 3 6-6" style={S} /></>,
  drop: <><path d="M13 2C9 9 6 13 6 17.5a7 7 0 0 0 14 0C20 13 17 9 13 2z" style={S} /><path d="M10 18a3 3 0 0 0 3 3" style={S} /></>,
  swords: <><path d="M3 3l15 15M23 3L8 18M15 21l6-6M5 15l6 6M19.5 19.5l3.5 3.5M6.5 19.5L3 23" /></>,
  crownTilt: <><g transform="rotate(-22 13 12)">{crown('M3 13l5 4 5-7 5 7 5-4-2 8H5z')}</g><path d="M2 6l3 1M3 2l3 2.5" opacity=".8" /><text x="19" y="25" textAnchor="middle" fontSize="8" fontWeight="800" style={F}>1</text></>,
  claw: <><path d="M5 2q5 10 1.5 22M12.5 1q5 11 1.5 24M20 2q5 10 1.5 22" style={S} /></>,
  crownCrack: <>{crown('M2 8l6 5 5-8 5 8 6-5-2.5 13h-17z')}<path d="M13 7l-2.2 4.3 3 2-2.3 4.7" style={S} stroke="#120c1b" strokeWidth="1.8" /><path d="M10 24.5h6" /></>,
  secret: <text x="13" y="21" textAnchor="middle" fontSize="19" fontWeight="800" style={F}>?</text>,
}

// tier 0 = bloccato (grigio); 4 = mitica (iridescente)
export function TrophyIcon({ t, tier = 0, size = 56, hidden = false, label }) {
  const id = useId().replace(/:/g, '')
  const fam = hidden ? 'segreti' : t.f
  const c = TIER_COLOR[tier]
  const stroke = tier === 4 ? `url(#m${id})` : c
  return (
    <svg className={'trophy-ic' + (tier ? ' on t' + tier : '')} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"
      style={{ '--tc': c, '--tf': tier ? c : '#3d3549' }}>
      <defs>
        <linearGradient id={'m' + id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF8AD8" /><stop offset=".5" stopColor="#A98BFF" /><stop offset="1" stopColor="#7FE3FF" />
        </linearGradient>
        <radialGradient id={'f' + id} cx=".5" cy=".35" r=".75">
          <stop offset="0" stopColor={tier ? c : '#2a2333'} stopOpacity={tier ? 0.32 : 1} />
          <stop offset="1" stopColor="#120c1b" />
        </radialGradient>
      </defs>
      <g fill={`url(#f${id})`} stroke={stroke} strokeWidth="2.6" strokeLinejoin="round">{FRAME[fam]}</g>
      <g stroke={stroke} fill="none" strokeLinecap="round">{DECOR[fam]}</g>
      <g transform={label ? 'translate(32 27) scale(1.02) translate(-13 -13)' : `translate(${fam === 'album' ? 33 : 32} ${fam === 'taglie' ? 34 : fam === 'tana' ? 36 : 33}) scale(1.14) translate(-13 -13)`} stroke={tier ? (tier === 4 ? `url(#m${id})` : c) : '#6E6680'}
        fill={tier ? (tier === 4 ? `url(#m${id})` : c) : '#6E6680'} strokeWidth="2" strokeLinecap="round"
        fontFamily='"Saira Variable", "Arial Narrow", sans-serif'>
        {hidden ? GLYPH.secret : GLYPH[t.g]}
      </g>
      {label && !hidden && <text x="32" y="51" textAnchor="middle" fontSize="9.5" fontWeight="800" letterSpacing=".04em"
        fill={tier ? (tier === 4 ? `url(#m${id})` : c) : '#6E6680'} fontFamily='"Saira Variable", "Arial Narrow", sans-serif'>{label}</text>}
    </svg>
  )
}
