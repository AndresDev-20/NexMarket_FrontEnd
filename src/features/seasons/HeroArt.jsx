import { Glyph } from './Glyph'
import h from './SeasonHero.module.css'

// Ilustraciones grandes y originales (SVG 520×200) para el banner del Inicio y la galería de Nexoon › Temporadas.
// Varias capas (cielo, fondo, medio, frente) y animaciones que solo mueven transform/opacity.

const rnd = (seed) => {
  let s = seed
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280)
}
const Stars = ({ n = 26, seed = 7, color = '#fff', maxY = 110 }) => {
  const r = rnd(seed)
  return (
    <g fill={color}>
      {Array.from({ length: n }, (_, i) => (
        <circle key={i} cx={r() * 520} cy={r() * maxY} r={r() * 1.3 + 0.5} className={h.twinkle} style={{ '--d': `${(r() * 3).toFixed(2)}s` }} />
      ))}
    </g>
  )
}
const G = ({ x, y, s = 1, children, className, style }) => (
  <g className={className} style={style}>
    <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>
  </g>
)
const Snowfall = ({ n = 34, seed = 3 }) => {
  const r = rnd(seed)
  return (
    <g fill="#fff">
      {Array.from({ length: n }, (_, i) => (
        <circle key={i} cx={r() * 520} cy={-10} r={r() * 1.8 + 0.8} opacity={0.5 + r() * 0.5} className={h.snow} style={{ '--d': `${(r() * 6).toFixed(2)}s`, '--t': `${(5 + r() * 5).toFixed(1)}s`, '--x': `${Math.round(r() * 30 - 15)}px` }} />
      ))}
    </g>
  )
}
const Firework = ({ x, y, c, d, r = 30, n = 16 }) => (
  <g className={h.burst} style={{ '--d': d, '--o': `${x}px ${y}px` }}>
    {Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * Math.PI) / n
      return (
        <g key={i}>
          <line x1={x + Math.cos(a) * r * 0.25} y1={y + Math.sin(a) * r * 0.25} x2={x + Math.cos(a) * r} y2={y + Math.sin(a) * r} stroke={c} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx={x + Math.cos(a) * (r + 5)} cy={y + Math.sin(a) * (r + 5)} r="1.6" fill={c} />
        </g>
      )
    })}
    <circle cx={x} cy={y} r="3" fill="#fff" />
  </g>
)
const House = ({ x, y, w = 46, h: hh = 34, roof = '#7F1D1D', wall = '#1E293B', lit = '#FCD34D', snow = true }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="0" y="0" width={w} height={hh} fill={wall} />
    <path d={`M-6 2L${w / 2} ${-hh * 0.7}L${w + 6} 2z`} fill={roof} />
    {snow && <path d={`M-6 2L${w / 2} ${-hh * 0.7}L${w + 6} 2l-4 3q-${w / 2} -10 -${w + 4} 0z`} fill="#fff" opacity=".95" />}
    <rect x={w * 0.14} y={hh * 0.28} width={w * 0.24} height={hh * 0.3} rx="2" fill={lit} className={h.flicker} />
    <rect x={w * 0.62} y={hh * 0.28} width={w * 0.24} height={hh * 0.3} rx="2" fill={lit} className={h.flicker} style={{ '--d': '1.3s' }} />
    <rect x={w * 0.42} y={hh * 0.55} width={w * 0.16} height={hh * 0.45} fill="#0F172A" />
  </g>
)
const Pine = ({ x, y, s = 1, c = '#14532D' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-2" y="0" width="4" height="8" fill="#3F2A14" />
    <path d="M0-40l14 20h-6l10 14h-7l9 8h-40l9-8h-7l10-14h-6z" fill={c} />
    <path d="M0-40l14 20h-6l10 14h-7l9 8h-20z" fill="#000" opacity=".18" />
  </g>
)

function Christmas() {
  return (
    <>
      <Stars seed={11} n={34} />
      <circle cx="400" cy="58" r="40" fill="#FEF3C7" />
      <circle cx="400" cy="58" r="54" fill="#FEF3C7" opacity=".12" />
      {/* Trineo de Papá Noel con renos: cruza el cielo de izquierda a derecha, hacia donde miran los renos */}
      <g className={h.sleigh}>
        <g transform="translate(300 56) scale(.9)">
          {[0, 34, 68].map((dx, i) => (
            <g key={i} transform={`translate(${dx} ${i % 2 ? -3 : 0})`}>
              <g className={h.gallop} style={{ '--d': `${i * 0.15}s` }}>
                <path d="M0 10q8-6 20-2l6-8 2 3-3 7q2 4-2 6l-2 6h-3l1-6q-8 2-14 0l-3 6H-1l2-7q-4-2-1-5z" fill="#A0522D" />
                <path d="M3 12q8 3 15 0" stroke="#F5DEB3" strokeWidth="2" strokeLinecap="round" fill="none" opacity=".8" />
                <path d="M24 0l-3-7m3 7l4-6m-6 2l-4-2m9-1l3-3" stroke="#E7C49A" strokeWidth="1.8" strokeLinecap="round" />
                <circle cx="25" cy="3" r="1" fill="#111827" />
                <path d="M6 9h14" stroke="#DC2626" strokeWidth="2" />
                <circle cx="13" cy="9" r="1.4" fill="#F5C542" />
                {i === 2 && <circle cx="29" cy="3" r="2.6" fill="#EF4444" className={h.twinkle} />}
              </g>
            </g>
          ))}
          {/* Riendas doradas */}
          <path d="M-46 10q24 4 46 0M0 10q18 2 34 0M34 10q18 2 34 0" stroke="#F5C542" strokeWidth="1.2" fill="none" />
          {/* Saco de regalos */}
          <path d="M-96 6q-4-14 8-16 10 2 8 16z" fill="#16A34A" />
          <circle cx="-90" cy="-10" r="3" fill="#DC2626" />
          {/* Papá Noel */}
          <circle cx="-68" cy="-2" r="6" fill="#FCD9B6" />
          <path d="M-74 0q6 10 12 0q-2 6-6 6t-6-6z" fill="#fff" />
          <path d="M-74-4q4-12 14-4l-14 4z" fill="#DC2626" />
          <circle cx="-59" cy="-8" r="2" fill="#fff" />
          <path d="M-78 10q2-10 10-10t10 10z" fill="#DC2626" />
          {/* Trineo */}
          <path d="M-92 8h38q6 0 8 6l2 6h-44q-8 0-8-6z" fill="#B91C1C" />
          <path d="M-92 8h38q6 0 8 6" stroke="#F5C542" strokeWidth="1.6" fill="none" />
          <path d="M-96 26h52q6 0 8-5" stroke="#F5C542" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M-86 20v6M-56 20v6" stroke="#F5C542" strokeWidth="1.6" />
        </g>
      </g>
      {/* Colinas, casitas y pinos */}
      <path d="M0 150q90-36 190-14t170-10 160 10v64H0z" fill="#CBD5E1" opacity=".35" />
      <Pine x={40} y={150} s={1.1} c="#166534" />
      <Pine x={70} y={154} s={0.8} c="#15803D" />
      <House x={110} y={134} w={52} h={36} />
      <g className={h.smoke} style={{ '--o': '150px 100px' }}>
        <circle cx="150" cy="96" r="5" fill="#E2E8F0" opacity=".5" />
        <circle cx="156" cy="86" r="6" fill="#E2E8F0" opacity=".35" />
      </g>
      <rect x="146" y="100" width="8" height="12" fill="#7F1D1D" />
      <House x={186} y={142} w={40} h={28} roof="#065F46" />
      <Pine x={256} y={160} s={1.3} c="#14532D" />
      <path d="M0 170q120-22 260-6t260-8v44H0z" fill="#F1F5F9" />
      <path d="M0 184q140-12 280-2t240-6v24H0z" fill="#fff" />
      {/* Árbol iluminado */}
      <g transform="translate(470 182)">
        <rect x="-4" y="-10" width="8" height="12" fill="#5B3A1A" />
        <path d="M0-104l30 44h-12l20 28h-14l18 24h-84l18-24h-14l20-28h-12z" fill="#15803D" />
        <path d="M0-104l30 44h-12l20 28h-14l18 24h-42z" fill="#000" opacity=".15" />
        <path d="M-20-46q20 10 34-4M-28-20q30 12 50-4M-34 2q36 10 64-4" stroke="#F5C542" strokeWidth="1.5" fill="none" opacity=".8" />
        {[[-10, -60, '#EF4444'], [12, -52, '#60A5FA'], [-18, -32, '#F5C542'], [10, -26, '#EF4444'], [26, -12, '#60A5FA'], [-26, -6, '#F472B6'], [0, -10, '#F5C542'], [-4, -80, '#60A5FA']].map(([x, y, c], i) => (
          <circle key={i} cx={x} cy={y} r="3.6" fill={c} className={h.chase} style={{ '--d': `${i * 0.18}s` }} />
        ))}
        <G x={-10} y={-122} s={0.85} className={h.twinkle}>
          <Glyph kind="star" color="#F5C542" size={24} />
        </G>
      </g>
      {/* Regalos */}
      {[[400, 176, '#DC2626', '#F5C542', 22], [424, 180, '#2563EB', '#fff', 18], [378, 182, '#16A34A', '#F5C542', 14]].map(([x, y, c, r, s], i) => (
        <g key={i} className={h.hop} style={{ '--d': `${i * 0.4}s` }}><g transform={`translate(${x} ${y - s})`}>
          <rect width={s} height={s} rx="2" fill={c} />
          <rect x={s / 2 - 2} width="4" height={s} fill={r} />
          <rect x="-2" y="-4" width={s + 4} height="5" rx="1.5" fill={c} />
          <path d={`M${s / 2} -4q-6-8-8-2t8 2q6-8 8-2t-8 2`} stroke={r} strokeWidth="2" fill="none" />
        </g></g>
      ))}
      <Snowfall />
    </>
  )
}

function NewYear({ year }) {
  return (
    <>
      <Stars seed={5} n={30} />
      <Firework x={110} y={56} c="#F5C542" d="0s" r={34} />
      <Firework x={250} y={38} c="#5FA8FF" d=".7s" r={28} />
      <Firework x={420} y={60} c="#FB7185" d="1.3s" r={36} />
      <Firework x={340} y={90} c="#A78BFA" d="1.9s" r={22} n={12} />
      <Firework x={60} y={100} c="#34D399" d="2.4s" r={20} n={12} />
      {/* Ciudad */}
      <path d="M0 200V150h22v-26h18v26h14v-44h24v44h12v-30h20v30h18v-58h10v-12h8v12h10v58h16v-36h26v36h14v-22h16v22h18v-50h22v50h12v-34h20v34h16v-62h8l6-14 6 14h8v62h14v-28h22v28h14v-42h24v42h12v-24h20v24h16V200z" fill="#0A1228" />
      {Array.from({ length: 46 }, (_, i) => {
        const r = rnd(i + 3)
        return <rect key={i} x={Math.round(r() * 510)} y={Math.round(110 + r() * 80)} width="3" height="4" fill="#F5C542" opacity=".8" className={h.flicker} style={{ '--d': `${(r() * 4).toFixed(2)}s` }} />
      })}
      {/* Copas brindando */}
      <g transform="translate(232 128)">
        <g className={h.toastL} style={{ '--o': '20px 60px' }}>
          <path d="M8 0h24l-4 26q-8 8-16 0z" fill="#FEF3C7" opacity=".9" />
          <path d="M10 8h20l-2 16q-8 6-16 0z" fill="#F5C542" />
          <rect x="18" y="30" width="4" height="22" fill="#FEF3C7" />
          <rect x="10" y="50" width="20" height="4" rx="2" fill="#FEF3C7" />
        </g>
        <g className={h.toastR} style={{ '--o': '40px 60px' }}>
          <path d="M28 0h24l-4 26q-8 8-16 0z" fill="#FEF3C7" opacity=".9" />
          <path d="M30 8h20l-2 16q-8 6-16 0z" fill="#F5C542" />
          <rect x="38" y="30" width="4" height="22" fill="#FEF3C7" />
          <rect x="30" y="50" width="20" height="4" rx="2" fill="#FEF3C7" />
        </g>
        {[[30, -6], [24, -14], [36, -16]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2" fill="#FFE08A" className={h.pop} style={{ '--d': `${i * 0.3}s` }} />
        ))}
      </g>
      <text x="400" y="186" textAnchor="middle" className={h.year}>
        {year}
      </text>
      {/* Confeti */}
      {Array.from({ length: 26 }, (_, i) => {
        const r = rnd(i + 40)
        const c = ['#F5C542', '#5FA8FF', '#FB7185', '#34D399', '#A78BFA'][i % 5]
        return <rect key={i} x={r() * 520} y={-8} width="4" height="7" rx="1" fill={c} className={h.snow} style={{ '--d': `${(r() * 6).toFixed(2)}s`, '--t': `${(4 + r() * 4).toFixed(1)}s`, '--x': `${Math.round(r() * 40 - 20)}px` }} />
      })}
    </>
  )
}

function Halloween() {
  return (
    <>
      <Stars seed={21} n={18} color="#FDE68A" maxY={90} />
      <circle cx="400" cy="62" r="46" fill="#FDBA74" />
      <circle cx="400" cy="62" r="64" fill="#FDBA74" opacity=".12" />
      <circle cx="386" cy="50" r="8" fill="#FB923C" opacity=".5" />
      <circle cx="414" cy="76" r="5" fill="#FB923C" opacity=".5" />
      {/* Casa embrujada */}
      <g transform="translate(330 70)">
        <path d="M20 130V50l-10 4 40-50 40 50-10-4v80z" fill="#1E1B4B" />
        <path d="M70 130V70l30-30 30 30v60z" fill="#1E1B4B" />
        <path d="M100 40v-20h6v26" fill="#1E1B4B" />
        <path d="M44 4l6-22 6 22" fill="#1E1B4B" />
        {[[36, 64], [52, 64], [36, 90], [92, 80], [110, 80]].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="10" height="13" rx="1" fill="#FB923C" className={h.flicker} style={{ '--d': `${i * 0.7}s` }} />
        ))}
        <path d="M52 130v-22q0-8 8-8t8 8v22z" fill="#0F0A1F" />
      </g>
      {/* Árbol seco */}
      <path d="M60 200V150q-2-20-16-34m16 18q10-16 26-20m-26 6q-14-10-28-6m28 22q12-4 20 4" stroke="#1E1B4B" strokeWidth="6" fill="none" strokeLinecap="round" />
      {/* Murciélagos */}
      {[[200, 40, 30], [260, 70, 22], [150, 80, 18], [300, 30, 16]].map(([x, y, s], i) => (
        <g key={i} className={h.bat} style={{ '--d': `${i * 0.9}s` }}>
          <G x={x} y={y}>
            <Glyph kind="bat" color="#2E1065" size={s} />
          </G>
        </g>
      ))}
      <path d="M0 176q120-26 260-8t260-6v38H0z" fill="#3B0764" />
      <path d="M0 188q140-14 280-4t240-4v20H0z" fill="#581C87" />
      {/* Calabazas que brillan */}
      {[[110, 156, 44], [168, 168, 30], [260, 166, 34]].map(([x, y, s], i) => (
        <g key={i}>
          <circle cx={x + s / 2} cy={y + s / 2} r={s * 0.7} fill="#F97316" opacity=".18" className={h.glow} style={{ '--d': `${i * 0.6}s` }} />
          <G x={x} y={y}>
            <Glyph kind="pumpkin" color="#F97316" size={s} />
          </G>
        </g>
      ))}
      <G x={210} y={92} className={h.float}>
        <Glyph kind="ghost" size={52} />
      </G>
      <path d="M0 0l52 0M0 0l40 34M0 0l0 52M0 16q14 6 20-2M0 32q22 8 34-6" stroke="#C9D1DD" strokeOpacity=".35" fill="none" />
      <g className={h.spider}>
        <line x1="40" y1="0" x2="40" y2="40" stroke="#C9D1DD" strokeOpacity=".4" />
        <G x={30} y={36}>
          <Glyph kind="spider" color="#111827" size={20} />
        </G>
      </g>
    </>
  )
}

function Independence() {
  return (
    <>
      <Firework x={300} y={40} c="#FCD116" d="0s" r={26} />
      <Firework x={440} y={52} c="#3B82F6" d=".8s" r={24} />
      <Firework x={370} y={30} c="#EF4444" d="1.6s" r={20} n={12} />
      {/* Cordillera */}
      <path d="M0 200V140l60-40 40 26 70-56 60 44 50-30 70 50 60-36 70 40 40-20v82z" fill="#0B3FD9" opacity=".18" />
      <path d="M0 200V160l80-30 60 22 80-40 70 36 90-26 70 30 70-12v60z" fill="#0B3FD9" opacity=".25" />
      {/* Bandera grande */}
      <g className={h.flag} style={{ '--o': '84px 40px' }}>
        <rect x="80" y="26" width="5" height="160" rx="2" fill="#E2E8F0" />
        <circle cx="82.5" cy="24" r="5" fill="#F5C542" />
        <path d="M85 30q45-12 90 0t90 0v40q-45 12-90 0t-90 0z" fill="#FCD116" />
        <path d="M85 70q45-12 90 0t90 0v20q-45 12-90 0t-90 0z" fill="#003893" />
        <path d="M85 90q45-12 90 0t90 0v20q-45 12-90 0t-90 0z" fill="#CE1126" />
        <path d="M85 30q45-12 90 0t90 0v80q-45 12-90 0t-90 0z" fill="url(#nx-flag-shade)" />
      </g>
      <defs>
        <linearGradient id="nx-flag-shade" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".15" />
          <stop offset="1" stopColor="#000" stopOpacity=".12" />
        </linearGradient>
      </defs>
      {/* Banderines */}
      <path d="M0 8q260 40 520 0" stroke="#E2E8F0" strokeOpacity=".7" fill="none" />
      {Array.from({ length: 22 }, (_, i) => {
        const x = i * 24 + 6
        const y = 8 + Math.sin((i / 21) * Math.PI) * 20
        return <path key={i} d={`M${x} ${y}l10 18 10-18z`} fill={['#FCD116', '#003893', '#CE1126'][i % 3]} className={h.pennant} style={{ '--o': `${x + 10}px ${y}px`, '--d': `${i * 0.12}s` }} />
      })}
      {/* Sombrero vueltiao (silueta sencilla) */}
      <g className={h.hop}><g transform="translate(400 150)">
        <ellipse cx="0" cy="20" rx="56" ry="12" fill="#F5F0E1" />
        <path d="M-26 20q4-34 26-34t26 34z" fill="#F5F0E1" />
        {[-6, 2, 10].map((y, i) => (
          <path key={i} d={`M${-26 + i * 3} ${y + 10}q26 -6 ${52 - i * 6} 0`} stroke="#111827" strokeWidth="2.4" fill="none" />
        ))}
        <ellipse cx="0" cy="20" rx="56" ry="12" fill="none" stroke="#111827" strokeWidth="2" strokeDasharray="4 3" />
      </g></g>
      {Array.from({ length: 22 }, (_, i) => {
        const r = rnd(i + 70)
        return <rect key={i} x={r() * 520} y={-8} width="4" height="7" rx="1" fill={['#FCD116', '#003893', '#CE1126'][i % 3]} className={h.snow} style={{ '--d': `${(r() * 6).toFixed(2)}s`, '--t': `${(4 + r() * 4).toFixed(1)}s`, '--x': `${Math.round(r() * 40 - 20)}px` }} />
      })}
    </>
  )
}

function Love({ friends }) {
  return (
    <>
      {Array.from({ length: 16 }, (_, i) => {
        const r = rnd(i + (friends ? 90 : 60))
        const c = ['#F43F5E', '#FB7185', '#FDA4AF', '#E11D48', '#F472B6'][i % 5]
        return (
          <g key={i} className={h.floatUp} style={{ '--d': `${(r() * 6).toFixed(2)}s`, '--t': `${(6 + r() * 4).toFixed(1)}s` }}>
            <G x={r() * 500} y={170 + r() * 30} s={0.6 + r() * 0.9}>
              <Glyph kind="heart" color={c} size={24} />
            </G>
          </g>
        )
      })}
      {friends ? (
        <>
          {/* Dos tazas brindando y globos */}
          {[[300, '#F472B6', 0], [354, '#60A5FA', 0.5]].map(([x, c, d], i) => (
            <g key={i} className={i ? h.toastR : h.toastL} style={{ '--o': `${x + 20}px 180px`, '--d': `${d}s` }}>
              <rect x={x} y="128" width="40" height="46" rx="8" fill={c} />
              <path d={`M${x + 40} 140q16 0 16 12t-16 12`} stroke={c} strokeWidth="6" fill="none" />
              <G x={x + 10} y={140} s={0.8}>
                <Glyph kind="heart" color="#fff" size={24} />
              </G>
              <path d={`M${x + 12} 120q-4-10 4-16M${x + 24} 120q-4-10 4-16`} stroke="#fff" strokeOpacity=".6" strokeWidth="2" fill="none" className={h.steam} />
            </g>
          ))}
          {[[430, 40, '#F43F5E'], [460, 60, '#FBBF24'], [404, 70, '#60A5FA']].map(([x, y, c], i) => (
            <g key={i} className={h.float} style={{ '--d': `${i * 0.5}s` }}>
              <G x={x} y={y}>
                <Glyph kind="balloon" color={c} size={44} />
              </G>
            </g>
          ))}
        </>
      ) : (
        <>
          <G x={300} y={52} s={4.4} className={h.beat} style={{ '--o': '353px 105px' }}>
            <Glyph kind="heart" color="#E11D48" size={24} />
          </G>
          <G x={430} y={110} className={h.float}>
            <Glyph kind="envelope" color="#F43F5E" size={56} />
          </G>
        </>
      )}
    </>
  )
}

function Mother() {
  return (
    <>
      {/* Ramo */}
      <g transform="translate(360 60)">
        {[[-40, 0, '#EC4899', 46], [0, -24, '#F9A8D4', 52], [36, -4, '#C084FC', 44], [-20, 34, '#FB7185', 40], [24, 30, '#F472B6', 42], [-56, 40, '#FDA4AF', 32], [56, 34, '#E879F9', 34]].map(([x, y, c, s], i) => (
          <g key={i}>
            <path d={`M${x + s / 2} ${y + s / 2}L22 120`} stroke="#15803D" strokeWidth="2.5" />
            <G x={x} y={y} className={h.bloom} style={{ '--o': `${360 + x + s / 2}px ${60 + y + s / 2}px`, '--d': `${i * 0.3}s` }}>
              <Glyph kind="flower" color={c} size={s} />
            </G>
          </g>
        ))}
        <path d="M-6 100h56l-10 40h-36z" fill="#A855F7" />
        <path d="M-6 100l28 20 28-20" stroke="#fff" strokeOpacity=".5" strokeWidth="3" fill="none" />
      </g>
      {/* Mariposas */}
      {[[210, 60, '#F472B6'], [270, 110, '#C084FC'], [480, 40, '#FB7185']].map(([x, y, c], i) => (
        <g key={i} className={h.butterfly} style={{ '--d': `${i * 0.8}s` }}>
          <g transform={`translate(${x} ${y})`}>
            <g className={h.wings}>
              <path d="M0 0q-14-14-16 0t16 4z" fill={c} />
              <path d="M0 0q14-14 16 0t-16 4z" fill={c} opacity=".85" />
            </g>
            <rect x="-1" y="-4" width="2" height="10" rx="1" fill="#4C1D95" />
          </g>
        </g>
      ))}
      {Array.from({ length: 14 }, (_, i) => {
        const r = rnd(i + 120)
        return (
          <g key={i} className={h.floatUp} style={{ '--d': `${(r() * 6).toFixed(2)}s`, '--t': `${(7 + r() * 4).toFixed(1)}s` }}>
            <G x={r() * 520} y={180 + r() * 20} s={0.5 + r() * 0.6}>
              <Glyph kind={i % 2 ? 'petal' : 'heart'} color={['#F9A8D4', '#FDA4AF', '#E9D5FF'][i % 3]} size={20} />
            </G>
          </g>
        )
      })}
    </>
  )
}

function Father() {
  return (
    <>
      <Stars seed={33} n={20} color="#FDE68A" />
      {/* Trofeo #1 */}
      <g className={h.float}><g transform="translate(380 34)">
        <path d="M20 0h60v30q0 34-30 40-30-6-30-40z" fill="#F5C542" />
        <path d="M20 8H6q0 26 18 30M80 8h14q0 26-18 30" stroke="#F5C542" strokeWidth="6" fill="none" />
        <rect x="44" y="70" width="12" height="20" fill="#D97706" />
        <rect x="28" y="90" width="44" height="14" rx="3" fill="#92400E" />
        <text x="50" y="40" textAnchor="middle" className={h.badge}>
          #1
        </text>
        <path d="M30 6q4 20 12 28" stroke="#fff" strokeOpacity=".5" strokeWidth="4" fill="none" strokeLinecap="round" />
      </g></g>
      <G x={230} y={50} s={2.4} className={h.sway} style={{ '--o': '258px 50px' }}>
        <Glyph kind="tie" color="#60A5FA" size={30} />
      </G>
      <G x={300} y={118} s={1.4} className={h.hop}>
        <Glyph kind="hat" color="#94A3B8" size={44} />
      </G>
      <g transform="translate(470 140)">
        <rect x="0" y="0" width="38" height="42" rx="6" fill="#F4F7FB" />
        <path d="M38 10q14 0 14 11t-14 11" stroke="#F4F7FB" strokeWidth="5" fill="none" />
        <text x="19" y="27" textAnchor="middle" className={h.mug}>
          PAPÁ
        </text>
        <path d="M10-8q-4-10 4-16M24-8q-4-10 4-16" stroke="#fff" strokeOpacity=".6" strokeWidth="2" fill="none" className={h.steam} />
      </g>
      {[[200, 150], [440, 20], [500, 100], [270, 24]].map(([x, y], i) => (
        <G key={i} x={x} y={y} className={h.twinkle} style={{ '--d': `${i * 0.5}s` }}>
          <Glyph kind="star" color="#F59E0B" size={18} />
        </G>
      ))}
    </>
  )
}

function Kids() {
  return (
    <>
      <circle cx="460" cy="44" r="26" fill="#FCD34D" />
      <g className={h.spin} style={{ '--o': '460px 44px' }}>
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i * Math.PI) / 6
          return <line key={i} x1={460 + Math.cos(a) * 32} y1={44 + Math.sin(a) * 32} x2={460 + Math.cos(a) * 42} y2={44 + Math.sin(a) * 42} stroke="#FCD34D" strokeWidth="3" strokeLinecap="round" />
        })}
      </g>
      {[[40, 30, 1.2], [240, 50, 0.9], [360, 20, 1]].map(([x, y, s], i) => (
        <g key={i} className={h.cloud} style={{ '--d': `${i * -6}s` }}>
          <g transform={`translate(${x} ${y}) scale(${s})`}>
            <path d="M0 20q0-12 12-12 4-10 16-8 10-6 18 4 12 0 12 12 0 8-10 8H8q-8 0-8-4z" fill="#fff" opacity=".9" />
          </g>
        </g>
      ))}
      <g className={h.kite}>
        <G x={250} y={60} s={1.5}>
          <Glyph kind="kite" color="#22C55E" size={40} />
        </G>
        <path d="M280 120q-20 30 0 60t-10 40" stroke="#fff" strokeOpacity=".6" fill="none" />
      </g>
      {[[330, 70, '#EC4899'], [370, 54, '#3B82F6'], [404, 80, '#F59E0B'], [350, 96, '#A855F7']].map(([x, y, c], i) => (
        <g key={i} className={h.float} style={{ '--d': `${i * 0.4}s` }}>
          <G x={x} y={y}>
            <Glyph kind="balloon" color={c} size={48} />
          </G>
        </g>
      ))}
      <path d="M0 176q130-24 260-6t260-8v38H0z" fill="#16A34A" />
      <path d="M0 188q140-10 280-2t240-6v20H0z" fill="#15803D" />
      {[60, 120, 190, 420, 480].map((x, i) => (
        <G key={i} x={x} y={168} s={0.7} className={h.bloom} style={{ '--o': `${x + 10}px 178px`, '--d': `${i * 0.3}s` }}>
          <Glyph kind="flower" color={['#F472B6', '#FBBF24', '#F87171', '#A78BFA', '#FB923C'][i]} size={24} />
        </G>
      ))}
    </>
  )
}

const ART = {
  christmas: Christmas,
  newyear: NewYear,
  halloween: Halloween,
  independence: Independence,
  valentine: () => <Love />,
  friendship: () => <Love friends />,
  mother: Mother,
  father: Father,
  kids: Kids,
}

/** Ilustración grande de una temporada. */
export function HeroArt({ seasonId, className, fit = 'xMidYMax slice' }) {
  const Art = ART[seasonId]
  if (!Art) return null
  return (
    <svg className={className} viewBox="0 0 520 200" preserveAspectRatio={fit} aria-hidden="true">
      <Art year={new Date().getFullYear()} />
    </svg>
  )
}
