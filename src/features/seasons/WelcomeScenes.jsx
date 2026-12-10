// Escenas animadas de la bienvenida (SVG 400×240). Regla: la clase de animación va en un <g> que NO tiene atributo
// transform (el CSS lo reemplazaría); la posición va en un <g> interno.
import s from './WelcomeScenes.module.css'

const rnd = (i, k = 1) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
const v = (vars) => vars // style con variables CSS
const range = (n) => Array.from({ length: n }, (_, i) => i)

function Stars({ n = 16, h = 120, color = '#fff' }) {
  return range(n).map((i) => (
    <circle key={i} className={s.twinkle} cx={rnd(i) * 400} cy={rnd(i, 2) * h} r={0.6 + rnd(i, 3) * 1.3} fill={color} style={v({ '--d': `${rnd(i, 4) * 2}s` })} />
  ))
}

function Burst({ x, y, color, delay, r = 34, rays = 12 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={s.burst} style={v({ '--d': `${delay}s` })}>
        {range(rays).map((i) => {
          const a = (i / rays) * Math.PI * 2
          return <line key={i} x1={Math.cos(a) * r * 0.25} y1={Math.sin(a) * r * 0.25} x2={Math.cos(a) * r} y2={Math.sin(a) * r} stroke={color} strokeWidth="2.4" strokeLinecap="round" />
        })}
        {range(rays).map((i) => {
          const a = ((i + 0.5) / rays) * Math.PI * 2
          return <circle key={`d${i}`} cx={Math.cos(a) * r * 0.72} cy={Math.sin(a) * r * 0.72} r="1.8" fill="#fff" />
        })}
      </g>
    </g>
  )
}

function Confetti({ n = 26, colors }) {
  return range(n).map((i) => (
    <rect
      key={i}
      className={s.confetti}
      x={rnd(i, 5) * 400}
      y={-10}
      width="5"
      height="9"
      rx="1.5"
      fill={colors[i % colors.length]}
      style={v({ '--d': `${rnd(i, 6) * 2.4}s`, '--t': `${2.4 + rnd(i, 7) * 1.6}s`, '--r': `${rnd(i, 8) * 720 - 360}deg` })}
    />
  ))
}

function Heart({ size = 1, fill }) {
  return <path transform={`scale(${size})`} d="M0 6 C-10 -6 -24 4 -12 16 L0 27 L12 16 C24 4 10 -6 0 6Z" fill={fill} />
}

/* ---------------------------------------------------------------- Navidad */
function Reindeer({ x, nose }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <g className={s.gallop} style={v({ '--d': `${x / 200}s` })}>
        <line x1="-6" y1="6" x2="-9" y2="16" stroke="#7A3E1A" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="6" y1="6" x2="10" y2="16" stroke="#7A3E1A" strokeWidth="2.4" strokeLinecap="round" />
      </g>
      <ellipse cx="0" cy="3" rx="11" ry="6" fill="#A0522D" />
      <ellipse cx="-1" cy="2" rx="8" ry="2.6" fill="#C08A5B" opacity=".6" />
      <path d="M9 0 L14 -8" stroke="#A0522D" strokeWidth="4" strokeLinecap="round" />
      <circle cx="16" cy="-10" r="4.4" fill="#A0522D" />
      <path d="M14 -14 l-3 -7 M13 -17 l-4 -1 M18 -14 l2 -7 M19 -17 l3 -2" stroke="#E2C290" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="20" cy="-9" r={nose ? 2.2 : 1.4} fill={nose ? '#FF3B3B' : '#3B2412'} className={nose ? s.nose : undefined} />
      <path d="M4 -1 h8" stroke="#DC2626" strokeWidth="2" />
      <circle cx="8" cy="-1" r="1.4" fill="#F5C542" />
    </g>
  )
}

function Christmas() {
  const lights = [
    [330, 150, '#F43F5E'], [318, 168, '#F5C542'], [342, 170, '#5FA8FF'], [310, 188, '#22C55E'], [330, 190, '#F43F5E'], [352, 188, '#F5C542'],
    [305, 207, '#5FA8FF'], [322, 210, '#F43F5E'], [340, 209, '#22C55E'], [358, 206, '#5FA8FF'],
  ]
  return (
    <svg viewBox="0 0 400 240" className={s.svg} aria-hidden="true">
      <defs>
        <linearGradient id="wx-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#081230" />
          <stop offset="1" stopColor="#1C2E66" />
        </linearGradient>
        <radialGradient id="wx-moon">
          <stop offset="0" stopColor="#FFF6D8" stopOpacity=".55" />
          <stop offset="1" stopColor="#FFF6D8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="240" fill="url(#wx-sky)" />
      <Stars n={22} />
      <circle cx="250" cy="70" r="62" fill="url(#wx-moon)" className={s.glowPulse} />
      <circle cx="250" cy="70" r="32" fill="#FFF3C4" />
      <circle cx="240" cy="62" r="5" fill="#F1E2A6" />
      <circle cx="262" cy="80" r="3.5" fill="#F1E2A6" />
      {/* trineo: los renos adelante jalan, el trineo detrás */}
      <g className={s.sleigh}>
        <g transform="translate(0 70)">
          <path d="M-56 2 C-20 -4 10 -6 58 -2" stroke="#F5C542" strokeWidth="1.2" fill="none" />
          <Reindeer x={14} />
          <Reindeer x={36} />
          <Reindeer x={60} nose />
          <g transform="translate(-74 -6)">
            <ellipse cx="14" cy="-8" rx="9" ry="8" fill="#15803D" />
            <circle cx="28" cy="-10" r="5" fill="#F6D3B3" />
            <path d="M22 -13 L28 -24 L34 -13Z" fill="#DC2626" />
            <circle cx="28" cy="-24" r="2" fill="#fff" />
            <path d="M24 -8 q4 7 8 0" fill="#fff" />
            <path d="M22 -6 h14 v10 h-14z" fill="#DC2626" />
            <path d="M0 0 H40 Q44 0 42 8 H6 Q0 8 0 0Z" fill="#B91C1C" />
            <path d="M2 12 H44 Q50 12 50 6" stroke="#F5C542" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
        </g>
      </g>
      <path d="M0 190 C80 160 150 200 220 182 C290 166 340 178 400 168 V240 H0Z" fill="#E6EEFA" />
      <path d="M0 214 C90 196 180 222 270 206 C330 196 370 204 400 200 V240 H0Z" fill="#FFFFFF" />
      {/* casas */}
      <g transform="translate(60 168)">
        <path d="M0 18 L22 0 L44 18Z" fill="#fff" />
        <rect x="4" y="18" width="36" height="24" fill="#22305F" />
        <rect x="10" y="24" width="8" height="8" fill="#FCD34D" className={s.window} />
        <rect x="26" y="24" width="8" height="8" fill="#FCD34D" className={s.window} style={v({ '--d': '.7s' })} />
      </g>
      <g transform="translate(120 178)">
        <path d="M0 14 L17 0 L34 14Z" fill="#fff" />
        <rect x="3" y="14" width="28" height="20" fill="#2B3B70" />
        <rect x="12" y="19" width="9" height="8" fill="#FCD34D" className={s.window} style={v({ '--d': '1.2s' })} />
      </g>
      {/* árbol con luces que se encienden en secuencia */}
      <g>
        <path d="M330 128 L298 176 H362Z" fill="#15803D" />
        <path d="M330 148 L292 200 H368Z" fill="#16A34A" />
        <path d="M330 170 L286 222 H374Z" fill="#15803D" />
        <rect x="324" y="222" width="12" height="10" fill="#7A3E1A" />
        {lights.map(([x, y, c], i) => (
          <circle key={i} cx={x} cy={y} r="3.2" fill={c} className={s.bulb} style={v({ '--d': `${0.25 + i * 0.18}s` })} />
        ))}
        <g transform="translate(330 124)">
          <g className={s.starSpin}>
            <path d="M0 -11 L3 -3 L11 -3 L5 2 L7 10 L0 5 L-7 10 L-5 2 L-11 -3 L-3 -3Z" fill="#F5C542" />
          </g>
        </g>
      </g>
      <g transform="translate(250 212)">
        <rect width="18" height="16" fill="#DC2626" rx="2" />
        <rect x="7.5" width="3" height="16" fill="#F5C542" />
        <rect x="24" y="4" width="14" height="12" fill="#2F7BFF" rx="2" />
        <rect x="29.5" y="4" width="3" height="12" fill="#fff" />
      </g>
      {/* nieve */}
      {range(34).map((i) => (
        <circle key={i} className={s.snow} cx={rnd(i, 9) * 400} cy={-8} r={1 + rnd(i, 10) * 2} fill="#fff" style={v({ '--d': `${rnd(i, 11) * 4}s`, '--t': `${3.2 + rnd(i, 12) * 2.5}s`, '--x': `${rnd(i, 13) * 30 - 15}px` })} />
      ))}
    </svg>
  )
}

/* ---------------------------------------------------------------- Halloween */
function Bat({ x, y, delay, scale = 1 }) {
  return (
    <g className={s.batFly} style={v({ '--d': `${delay}s` })}>
      <g transform={`translate(${x} ${y}) scale(${scale})`}>
        <g className={s.flap}>
          <path d="M0 0 C-6 -8 -14 -6 -20 -2 C-15 -1 -13 3 -10 2 C-8 5 -4 4 0 3 C4 4 8 5 10 2 C13 3 15 -1 20 -2 C14 -6 6 -8 0 0Z" fill="#0B0614" />
        </g>
        <circle cx="-1.5" cy="0" r=".8" fill="#FF3B3B" />
        <circle cx="1.5" cy="0" r=".8" fill="#FF3B3B" />
      </g>
    </g>
  )
}

function Halloween() {
  return (
    <svg viewBox="0 0 400 240" className={s.svg} aria-hidden="true">
      <defs>
        <linearGradient id="wh-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#05020C" />
          <stop offset=".7" stopColor="#1B0B30" />
          <stop offset="1" stopColor="#2A0F3D" />
        </linearGradient>
        <radialGradient id="wh-moon">
          <stop offset="0" stopColor="#B6FF8A" stopOpacity=".5" />
          <stop offset="1" stopColor="#B6FF8A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="wh-brew">
          <stop offset="0" stopColor="#7CFFB0" />
          <stop offset="1" stopColor="#15C26B" />
        </radialGradient>
        <filter id="wh-blur">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <rect width="400" height="240" fill="url(#wh-sky)" />
      <Stars n={12} h={90} color="#C4B5FD" />
      <circle cx="78" cy="62" r="70" fill="url(#wh-moon)" className={s.glowPulse} />
      <circle cx="78" cy="62" r="34" fill="#E9F7C9" />
      <circle cx="68" cy="54" r="6" fill="#CFE3A6" />
      <circle cx="90" cy="72" r="4" fill="#CFE3A6" />
      <g className={s.cloud}>
        <path d="M30 70 q20 -14 40 0 q18 -10 34 4 q-36 10 -74 -4Z" fill="#0E0718" opacity=".85" />
      </g>
      <Bat x={20} y={50} delay={0} />
      <Bat x={-10} y={86} delay={0.9} scale={0.7} />
      <Bat x={40} y={30} delay={1.8} scale={0.85} />
      {/* árbol muerto */}
      <path d="M0 240 V160 C8 150 14 132 10 112 M10 140 C20 128 34 126 44 112 M12 124 C4 114 -2 104 -6 98 M30 128 C38 130 46 136 52 134" stroke="#0B0614" strokeWidth="7" fill="none" strokeLinecap="round" />
      {/* lápidas y suelo */}
      <path d="M0 214 C80 200 160 210 240 204 C310 198 360 206 400 202 V240 H0Z" fill="#0B0614" />
      <g fill="#241634">
        <path d="M120 214 v-20 a10 10 0 0 1 20 0 v20Z" />
        <path d="M360 210 v-16 a8 8 0 0 1 16 0 v16Z" />
      </g>
      <text x="130" y="204" fontSize="6" textAnchor="middle" fill="#5B4472" fontWeight="700">RIP</text>
      {/* ojos que parpadean en la oscuridad */}
      {[[40, 222, 0], [300, 224, 1.1], [382, 226, 2]].map(([x, y, d], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <g className={s.blink} style={v({ '--d': `${d}s` })}>
            <ellipse cx="-4" cy="0" rx="2.4" ry="1.6" fill="#FDE047" />
            <ellipse cx="4" cy="0" rx="2.4" ry="1.6" fill="#FDE047" />
          </g>
        </g>
      ))}
      {/* humo verde del caldero */}
      {range(6).map((i) => (
        <circle key={i} className={s.smoke} cx={196 + (i % 3) * 8} cy="168" r={10 + (i % 2) * 6} fill="#3BFF8F" filter="url(#wh-blur)" style={v({ '--d': `${i * 0.45}s` })} />
      ))}
      {/* caldero */}
      <g>
        <ellipse cx="206" cy="176" rx="30" ry="7" fill="url(#wh-brew)" className={s.brew} />
        <path d="M176 176 C176 210 236 210 236 176Z" fill="#0F0A16" />
        <path d="M178 180 C180 200 232 200 234 180" stroke="#2A2236" strokeWidth="2" fill="none" />
        <rect x="174" y="173" width="64" height="6" rx="3" fill="#1C1526" />
        <path d="M186 204 l-6 10 M226 204 l6 10" stroke="#0F0A16" strokeWidth="4" strokeLinecap="round" />
        {range(5).map((i) => (
          <circle key={i} className={s.bubble} cx={194 + i * 6} cy="174" r={1.6 + (i % 2)} fill="#9CFFC4" style={v({ '--d': `${i * 0.33}s` })} />
        ))}
        <path d="M192 214 q8 -14 14 -2 q6 -14 14 2Z" fill="#F97316" className={s.fire} />
      </g>
      {/* bruja */}
      <g transform="translate(292 78) scale(1.2)">
        <path d="M-6 30 C-18 70 -30 104 -34 126 H44 C40 100 30 66 18 30Z" fill="#1A1028" />
        <path d="M-6 30 C-12 60 -14 90 -10 126" stroke="#2C1B44" strokeWidth="3" fill="none" />
        {/* brazo con la varita apuntando al caldero */}
        <g className={s.wandArm}>
          <path d="M-4 44 C-22 50 -38 58 -50 64" stroke="#1A1028" strokeWidth="10" strokeLinecap="round" fill="none" />
          <circle cx="-52" cy="65" r="5" fill="#7BB661" />
          <line x1="-54" y1="66" x2="-74" y2="76" stroke="#5B3A1A" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="-76" cy="77" r="4" fill="#B6FF8A" className={s.wandTip} />
        </g>
        {/* cabeza */}
        <path d="M-2 26 C-12 8 4 -6 16 4 C22 12 22 22 14 30Z" fill="#2B1A12" />
        <path d="M0 10 C-4 18 -2 28 6 30 C12 30 14 22 12 12Z" fill="#7BB661" />
        <path d="M0 16 L-9 22 L0 22Z" fill="#6FA556" />
        <circle cx="3" cy="15" r="2.4" fill="#FF2E2E" opacity=".45" className={s.witchEye} />
        <circle cx="3" cy="15" r="1.3" fill="#FF5A5A" />
        <path d="M1 25 q3 2 6 0" stroke="#2D4A1F" strokeWidth="1.2" fill="none" />
        {/* sombrero */}
        <path d="M-18 8 Q6 2 30 8 L24 11 Q6 6 -12 11Z" fill="#0B0614" />
        <path d="M-6 8 C-2 -10 4 -26 24 -40 C14 -22 16 -8 20 6Z" fill="#0B0614" />
        <path d="M-6 4 Q6 0 18 3 L19 7 Q6 4 -6 8Z" fill="#7C3AED" />
        <rect x="4" y="1.5" width="5" height="5" fill="#F5C542" />
      </g>
      {/* hechizo: chispas de la varita al caldero */}
      {range(10).map((i) => (
        <circle key={i} className={s.spell} cx="210" cy="169" r={1.4 + (i % 3) * 0.8} fill={i % 2 ? '#B6FF8A' : '#C084FC'} style={v({ '--d': `${0.5 + i * 0.16}s`, '--sx': `${rnd(i, 3) * 16 - 8}px` })} />
      ))}
      {/* relámpago */}
      <path className={s.bolt} d="M300 0 L286 40 L298 42 L280 92 L310 34 L298 32 L312 0Z" fill="#E9D5FF" />
      <rect width="400" height="240" fill="#E9D5FF" className={s.flash} />
    </svg>
  )
}

/* ---------------------------------------------------------------- Año Nuevo */
function NewYear() {
  const now = new Date()
  const year = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear()
  return (
    <svg viewBox="0 0 400 240" className={s.svg} aria-hidden="true">
      <defs>
        <linearGradient id="wn-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#050A1E" />
          <stop offset="1" stopColor="#1B1F4A" />
        </linearGradient>
        <linearGradient id="wn-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF1B0" />
          <stop offset="1" stopColor="#E3A812" />
        </linearGradient>
      </defs>
      <rect width="400" height="240" fill="url(#wn-sky)" />
      <Stars n={20} />
      {['3', '2', '1'].map((n, i) => (
        <text key={n} x="200" y="132" textAnchor="middle" fontSize="88" fontWeight="800" fill="#fff" fontFamily="Montserrat, sans-serif" className={s.count} style={v({ '--d': `${i * 0.55}s` })}>
          {n}
        </text>
      ))}
      <g className={s.yearIn}>
        <text x="200" y="128" textAnchor="middle" fontSize="70" fontWeight="800" fill="url(#wn-gold)" fontFamily="Montserrat, sans-serif" stroke="#7A5A00" strokeWidth=".6">
          {year}
        </text>
      </g>
      <Burst x={80} y={62} color="#F5C542" delay={1.75} />
      <Burst x={320} y={56} color="#5FA8FF" delay={2.05} r={40} />
      <Burst x={200} y={40} color="#F472B6" delay={2.35} r={28} />
      <Burst x={130} y={92} color="#22C55E" delay={2.7} r={24} />
      <Burst x={282} y={100} color="#F5C542" delay={3.0} r={30} />
      <Burst x={60} y={36} color="#C084FC" delay={3.35} r={22} />
      {/* ciudad */}
      <g fill="#0A0F2A">
        {[[0, 170, 40], [38, 150, 28], [64, 182, 36], [98, 140, 26], [122, 165, 40], [160, 178, 30], [188, 150, 24], [210, 172, 38], [246, 134, 30], [274, 160, 40], [312, 176, 30], [340, 146, 28], [366, 168, 34]].map(([x, y, wdt], i) => (
          <rect key={i} x={x} y={y} width={wdt} height={240 - y} />
        ))}
      </g>
      {range(40).map((i) => (
        <rect key={i} x={6 + rnd(i, 14) * 384} y={150 + rnd(i, 15) * 80} width="3" height="4" fill="#FCD34D" opacity=".75" className={s.window} style={v({ '--d': `${rnd(i, 16) * 3}s` })} />
      ))}
      <Confetti n={22} colors={['#F5C542', '#5FA8FF', '#F472B6', '#fff']} />
    </svg>
  )
}

/* ---------------------------------------------------------------- Corazones (San Valentín / Amor y Amistad) */
function Hearts({ friends }) {
  return (
    <svg viewBox="0 0 400 240" className={s.svg} aria-hidden="true">
      <defs>
        <radialGradient id="wv-bg" cx=".5" cy=".45" r=".8">
          <stop offset="0" stopColor={friends ? '#FFE4EC' : '#FFE1E7'} />
          <stop offset="1" stopColor={friends ? '#F9A8D4' : '#FB7185'} />
        </radialGradient>
        <linearGradient id="wv-heart" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FB7185" />
          <stop offset="1" stopColor="#E11D48" />
        </linearGradient>
      </defs>
      <rect width="400" height="240" fill="url(#wv-bg)" />
      {range(16).map((i) => (
        <g key={i} transform={`translate(${rnd(i, 20) * 400} 250)`}>
          <g className={s.rise} style={v({ '--d': `${rnd(i, 21) * 3}s`, '--t': `${3 + rnd(i, 22) * 2}s`, '--x': `${rnd(i, 23) * 40 - 20}px` })}>
            <Heart size={0.35 + rnd(i, 24) * 0.4} fill={['#F43F5E', '#FB7185', '#fff', '#E11D48'][i % 4]} />
          </g>
        </g>
      ))}
      {friends ? (
        <>
          <g transform="translate(200 104)">
            <g className={s.joinL}>
              <Heart size={1.5} fill="#F472B6" />
            </g>
          </g>
          <g transform="translate(200 104)">
            <g className={s.joinR}>
              <Heart size={1.5} fill="#E11D48" />
            </g>
          </g>
          <g transform="translate(200 96)">
            <g className={s.popBig}>
              <Heart size={2.6} fill="url(#wv-heart)" />
              <text x="0" y="30" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff" fontFamily="Montserrat, sans-serif">
                AMIGOS
              </text>
            </g>
          </g>
        </>
      ) : (
        <g transform="translate(200 90)">
          <g className={s.beat}>
            <Heart size={3} fill="url(#wv-heart)" />
            <path d="M-40 40 q-10 -4 -14 -10" stroke="#fff" strokeWidth="2" fill="none" opacity=".7" />
          </g>
          <g className={s.arrow}>
            <line x1="-70" y1="60" x2="70" y2="10" stroke="#7A3E1A" strokeWidth="3" />
            <path d="M70 10 l-12 -1 l6 9Z" fill="#F5C542" />
            <path d="M-70 60 l-8 -6 M-66 58 l-8 -6" stroke="#E11D48" strokeWidth="3" />
          </g>
        </g>
      )}
      {range(8).map((i) => (
        <g key={i} transform={`translate(${60 + rnd(i, 30) * 280} ${30 + rnd(i, 31) * 160})`}>
          <path className={s.sparkle} d="M0 -6 L1.5 -1.5 L6 0 L1.5 1.5 L0 6 L-1.5 1.5 L-6 0 L-1.5 -1.5Z" fill="#fff" style={v({ '--d': `${rnd(i, 32) * 2}s` })} />
        </g>
      ))}
    </svg>
  )
}

/* ---------------------------------------------------------------- Madre: ramo que florece */
function Flower({ x, y, color, delay, size = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <g className={s.bloom} style={v({ '--d': `${delay}s` })}>
        {range(6).map((i) => (
          <ellipse key={i} cx="0" cy="-9" rx="6" ry="10" fill={color} transform={`rotate(${i * 60})`} />
        ))}
        <circle r="5.5" fill="#FDE047" />
      </g>
    </g>
  )
}

function Mother() {
  const flowers = [
    [200, 92, '#EC4899', 0.5, 1.3], [168, 110, '#F9A8D4', 0.75, 1], [232, 108, '#C084FC', 0.95, 1.05], [184, 74, '#FB7185', 1.15, 0.9], [220, 70, '#F472B6', 1.35, 0.95], [150, 84, '#A855F7', 1.55, 0.8], [252, 86, '#F9A8D4', 1.75, 0.85],
  ]
  return (
    <svg viewBox="0 0 400 240" className={s.svg} aria-hidden="true">
      <defs>
        <radialGradient id="wm-bg" cx=".5" cy=".4" r=".9">
          <stop offset="0" stopColor="#FFF1F7" />
          <stop offset="1" stopColor="#F5C2E0" />
        </radialGradient>
      </defs>
      <rect width="400" height="240" fill="url(#wm-bg)" />
      {flowers.map(([x, y], i) => (
        <path key={i} pathLength="1" className={s.stem} d={`M200 200 C${(x + 200) / 2} ${y + 60} ${x} ${y + 40} ${x} ${y}`} stroke="#16A34A" strokeWidth="3" fill="none" style={v({ '--d': `${i * 0.12}s` })} />
      ))}
      <path d="M176 196 L224 196 L214 236 H186Z" fill="#F472B6" />
      <path d="M176 196 L224 196 L222 204 H178Z" fill="#DB2777" />
      <path d="M190 210 q10 8 20 0 q-10 -4 -20 0Z" fill="#fff" opacity=".8" />
      {flowers.map(([x, y, c, d, sz], i) => (
        <Flower key={i} x={x} y={y} color={c} delay={d} size={sz} />
      ))}
      {[[90, 80, 0], [310, 120, 1]].map(([x, y, d], i) => (
        <g key={i} className={s.butterfly} style={v({ '--d': `${d}s` })}>
          <g transform={`translate(${x} ${y})`}>
            <g className={s.wings}>
              <path d="M0 0 C-12 -14 -18 -2 -10 4 C-16 10 -6 14 0 4Z" fill="#A855F7" />
              <path d="M0 0 C12 -14 18 -2 10 4 C16 10 6 14 0 4Z" fill="#EC4899" />
            </g>
            <rect x="-1" y="-4" width="2" height="12" rx="1" fill="#3B0764" />
          </g>
        </g>
      ))}
      {range(14).map((i) => (
        <ellipse key={i} className={s.petalFall} cx={rnd(i, 40) * 400} cy="-6" rx="3" ry="5" fill={['#F9A8D4', '#F472B6', '#E9D5FF'][i % 3]} style={v({ '--d': `${rnd(i, 41) * 3}s`, '--t': `${3 + rnd(i, 42) * 2}s`, '--x': `${rnd(i, 43) * 40 - 20}px` })} />
      ))}
    </svg>
  )
}

/* ---------------------------------------------------------------- Padre: trofeo */
function Father() {
  return (
    <svg viewBox="0 0 400 240" className={s.svg} aria-hidden="true">
      <defs>
        <radialGradient id="wf-bg" cx=".5" cy=".45" r=".9">
          <stop offset="0" stopColor="#1E3A8A" />
          <stop offset="1" stopColor="#081230" />
        </radialGradient>
        <linearGradient id="wf-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF1B0" />
          <stop offset=".5" stopColor="#F5C542" />
          <stop offset="1" stopColor="#B7791F" />
        </linearGradient>
      </defs>
      <rect width="400" height="240" fill="url(#wf-bg)" />
      <g transform="translate(200 120)">
        <g className={s.rays}>
          {range(16).map((i) => (
            <path key={i} d="M0 0 L-8 -150 L8 -150Z" fill="#5FA8FF" opacity=".12" transform={`rotate(${i * 22.5})`} />
          ))}
        </g>
      </g>
      <Stars n={14} h={240} color="#FDE68A" />
      <g className={s.trophyUp}>
        <g transform="translate(200 128)">
          <path d="M-34 -58 H34 C34 -20 20 -2 0 2 C-20 -2 -34 -20 -34 -58Z" fill="url(#wf-gold)" />
          <path d="M-34 -50 C-56 -50 -56 -22 -26 -16 M34 -50 C56 -50 56 -22 26 -16" stroke="#F5C542" strokeWidth="6" fill="none" />
          <rect x="-7" y="2" width="14" height="22" fill="#D69E2E" />
          <rect x="-28" y="24" width="56" height="12" rx="3" fill="#7A4A12" />
          <rect x="-36" y="36" width="72" height="16" rx="4" fill="#5B3A0E" />
          <text x="0" y="48" textAnchor="middle" fontSize="11" fontWeight="800" fill="#F5C542" fontFamily="Montserrat, sans-serif">
            PAPÁ N.º 1
          </text>
          <path d="M-8 -40 L0 -48 L8 -40 L0 -20Z" fill="#fff" opacity=".35" />
          <rect x="-60" y="-70" width="20" height="140" fill="#fff" opacity=".25" className={s.shine} />
        </g>
      </g>
      <Confetti n={26} colors={['#F5C542', '#5FA8FF', '#fff', '#1E6BFF']} />
    </svg>
  )
}

/* ---------------------------------------------------------------- Niños: globos y cometa */
function Kids() {
  const balloons = [
    [60, '#EF4444', 0], [110, '#F59E0B', 0.4], [300, '#3B82F6', 0.2], [350, '#22C55E', 0.6], [160, '#EC4899', 0.9], [250, '#A855F7', 1.2],
  ]
  return (
    <svg viewBox="0 0 400 240" className={s.svg} aria-hidden="true">
      <defs>
        <linearGradient id="wk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7DD3FC" />
          <stop offset="1" stopColor="#E0F2FE" />
        </linearGradient>
      </defs>
      <rect width="400" height="240" fill="url(#wk-sky)" />
      <g transform="translate(340 46)">
        <g className={s.sunSpin}>
          {range(12).map((i) => (
            <rect key={i} x="-2" y="-40" width="4" height="12" rx="2" fill="#FBBF24" transform={`rotate(${i * 30})`} />
          ))}
        </g>
        <circle r="22" fill="#FDE047" />
        <circle cx="-7" cy="-3" r="2.2" fill="#92400E" />
        <circle cx="7" cy="-3" r="2.2" fill="#92400E" />
        <path d="M-8 6 q8 8 16 0" stroke="#92400E" strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
      {[[40, 50, 0], [190, 34, 1.2]].map(([x, y, d], i) => (
        <g key={i} className={s.cloudDrift} style={v({ '--d': `${d}s` })}>
          <g transform={`translate(${x} ${y})`}>
            <path d="M0 10 q4 -14 18 -8 q8 -12 22 -2 q14 -2 14 10Z" fill="#fff" />
          </g>
        </g>
      ))}
      {/* cometa */}
      <g transform="translate(110 70)">
        <g className={s.kite}>
          <path d="M0 -26 L18 0 L0 30 L-18 0Z" fill="#EF4444" />
          <path d="M0 -26 L0 30 M-18 0 L18 0" stroke="#fff" strokeWidth="1.5" />
          <path d="M0 -26 L18 0 L0 0Z" fill="#F59E0B" />
          <path d="M0 30 q6 10 0 20 q-6 10 0 20 q6 10 0 20" stroke="#3B82F6" strokeWidth="1.5" fill="none" />
          {[44, 58, 72].map((y, i) => (
            <path key={i} d={`M-4 ${y} L4 ${y + 4} M4 ${y} L-4 ${y + 4}`} stroke={['#EC4899', '#22C55E', '#A855F7'][i]} strokeWidth="2.4" />
          ))}
        </g>
      </g>
      <path d="M110 100 C140 160 150 190 170 230" stroke="#64748B" strokeWidth="0.8" fill="none" />
      {balloons.map(([x, c, d], i) => (
        <g key={i} transform={`translate(${x} 280)`}>
          <g className={s.balloon} style={v({ '--d': `${d}s` })}>
            <ellipse cx="0" cy="0" rx="15" ry="19" fill={c} />
            <ellipse cx="-5" cy="-7" rx="4" ry="6" fill="#fff" opacity=".45" />
            <path d="M-3 18 L3 18 L0 22Z" fill={c} />
            <path d="M0 22 q6 14 -2 28 q-6 12 2 24" stroke="#475569" strokeWidth=".8" fill="none" />
          </g>
        </g>
      ))}
      <path d="M0 214 C80 202 160 220 240 208 C320 198 360 212 400 206 V240 H0Z" fill="#4ADE80" />
      <path d="M0 226 C100 216 200 232 300 222 C350 218 380 224 400 222 V240 H0Z" fill="#22C55E" />
      <Confetti n={18} colors={['#EF4444', '#F59E0B', '#3B82F6', '#EC4899', '#22C55E']} />
    </svg>
  )
}

/* ---------------------------------------------------------------- Independencia */
function Independence() {
  return (
    <svg viewBox="0 0 400 240" className={s.svg} aria-hidden="true">
      <defs>
        <linearGradient id="wi-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B2A6B" />
          <stop offset="1" stopColor="#2F6FD8" />
        </linearGradient>
      </defs>
      <rect width="400" height="240" fill="url(#wi-sky)" />
      <Stars n={10} h={100} />
      <Burst x={70} y={60} color="#FCD116" delay={0.9} r={36} />
      <Burst x={330} y={54} color="#CE1126" delay={1.3} r={34} />
      <Burst x={300} y={130} color="#FCD116" delay={1.8} r={26} />
      <Burst x={96} y={128} color="#fff" delay={2.2} r={24} />
      <Burst x={200} y={30} color="#CE1126" delay={2.7} r={22} />
      <rect x="138" y="40" width="5" height="190" rx="2" fill="#E5E7EB" />
      <circle cx="140.5" cy="38" r="5" fill="#F5C542" />
      <g transform="translate(143 46)">
        <g className={s.flagRaise}>
          <g className={s.flagWave}>
            <path d="M0 0 C40 -8 80 8 120 0 V40 C80 48 40 32 0 40Z" fill="#FCD116" />
            <path d="M0 40 C40 32 80 48 120 40 V60 C80 68 40 52 0 60Z" fill="#003893" />
            <path d="M0 60 C40 52 80 68 120 60 V80 C80 88 40 72 0 80Z" fill="#CE1126" />
          </g>
        </g>
      </g>
      <path d="M0 214 C80 204 160 216 240 208 C320 200 360 210 400 206 V240 H0Z" fill="#14532D" />
      <Confetti n={28} colors={['#FCD116', '#003893', '#CE1126', '#fff']} />
    </svg>
  )
}

/* ---------------------------------------------------------------- NexMarket (fuera de temporada) */
function Brand() {
  return (
    <svg viewBox="0 0 400 240" className={s.svg} aria-hidden="true">
      <defs>
        <linearGradient id="wb-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#050A18" />
          <stop offset="1" stopColor="#121C38" />
        </linearGradient>
        <radialGradient id="wb-glow">
          <stop offset="0" stopColor="#2F7BFF" stopOpacity=".55" />
          <stop offset="1" stopColor="#2F7BFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="240" fill="url(#wb-bg)" />
      {/* trazas de circuito que se dibujan */}
      {[
        'M0 40 H60 L80 60 H140',
        'M400 30 H330 L310 50 H260',
        'M0 120 H30 L50 100 H90',
        'M400 110 H360 L340 130 H300',
        'M120 0 V20 L140 40',
        'M280 0 V18 L262 36',
      ].map((d, i) => (
        <g key={i}>
          <path d={d} stroke="#1E6BFF" strokeWidth="1.6" fill="none" pathLength="1" className={s.trace} style={v({ '--d': `${i * 0.12}s` })} />
        </g>
      ))}
      {[[140, 60], [260, 50], [90, 100], [300, 130], [140, 40], [262, 36]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.6" fill="#5FA8FF" className={s.node} style={v({ '--d': `${0.6 + i * 0.1}s` })} />
      ))}
      <circle cx="200" cy="56" r="60" fill="url(#wb-glow)" className={s.glowPulse} />
      <g transform="translate(200 56)">
        <g className={s.logoPop}>
          <image href="/brand/nexmarket-mark.svg" x="-28" y="-28" width="56" height="56" />
        </g>
      </g>
      {/* mostrador */}
      <rect x="40" y="170" width="320" height="16" rx="4" fill="#1E293B" />
      <rect x="40" y="184" width="320" height="56" fill="#0F172A" />
      <rect x="40" y="170" width="320" height="3" fill="#5FA8FF" opacity=".6" />
      {/* vendedora */}
      <g transform="translate(118 112)">
        <path d="M-26 58 C-26 30 -16 20 0 20 C16 20 26 30 26 58Z" fill="#1E6BFF" />
        <path d="M-12 26 H12 V58 H-12Z" fill="#E2E8F0" />
        <text x="0" y="46" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1E6BFF" fontFamily="Montserrat, sans-serif">
          N
        </text>
        <rect x="-5" y="10" width="10" height="12" fill="#E0A37A" />
        <circle cx="0" cy="0" r="14" fill="#F1C09A" />
        <path d="M-15 0 C-16 -18 16 -20 15 -2 C10 -10 -6 -12 -15 0Z" fill="#3B2412" />
        <path d="M-15 0 C-18 10 -14 20 -10 24" stroke="#3B2412" strokeWidth="5" fill="none" strokeLinecap="round" />
        <circle cx="-5" cy="2" r="1.6" fill="#1F2937" />
        <circle cx="5" cy="2" r="1.6" fill="#1F2937" />
        <path d="M-5 8 q5 5 10 0" stroke="#9A3412" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        {/* brazo con el lector */}
        <g className={s.scanArm}>
          <path d="M18 30 C30 36 40 44 48 50" stroke="#1E6BFF" strokeWidth="9" strokeLinecap="round" fill="none" />
          <circle cx="50" cy="52" r="5" fill="#F1C09A" />
          <path d="M48 44 L66 40 L68 48 L54 54Z" fill="#334155" />
          <path d="M66 42 L84 52" stroke="#EF4444" strokeWidth="2" className={s.laser} />
        </g>
      </g>
      {/* producto que llega por el mostrador */}
      <g className={s.product}>
        <g transform="translate(200 146)">
          <rect x="-16" y="0" width="32" height="24" rx="3" fill="#F59E0B" />
          <rect x="-16" y="0" width="32" height="7" rx="3" fill="#FBBF24" />
          {range(7).map((i) => (
            <rect key={i} x={-10 + i * 3} y="11" width={i % 2 ? 1 : 2} height="9" fill="#1F2937" />
          ))}
        </g>
      </g>
      {/* caja registradora con comprobante */}
      <g transform="translate(292 120)">
        <g className={s.receipt}>
          <rect x="6" y="-30" width="30" height="34" fill="#fff" />
          {range(4).map((i) => (
            <rect key={i} x="10" y={-25 + i * 7} width={i === 3 ? 14 : 22} height="2.4" fill="#94A3B8" />
          ))}
        </g>
        <rect x="-6" y="0" width="56" height="50" rx="6" fill="#334155" />
        <rect x="0" y="6" width="44" height="16" rx="3" fill="#0B3FD9" />
        <text x="22" y="18" textAnchor="middle" fontSize="9" fontWeight="700" fill="#E0F2FE" fontFamily="Inter, sans-serif" className={s.total}>
          $ 25.000
        </text>
        {range(6).map((i) => (
          <rect key={i} x={4 + (i % 3) * 13} y={28 + Math.floor(i / 3) * 9} width="10" height="6" rx="1.5" fill="#64748B" />
        ))}
      </g>
      <g transform="translate(314 100)">
        <g className={s.check}>
          <circle r="11" fill="#16A34A" />
          <path d="M-5 0 L-1 4 L6 -4" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
      {range(8).map((i) => (
        <circle key={i} className={s.coin} cx={250 + rnd(i, 50) * 110} cy="96" r="4" fill="#F5C542" stroke="#B7791F" strokeWidth="1" style={v({ '--d': `${1.9 + i * 0.08}s`, '--x': `${rnd(i, 51) * 50 - 25}px` })} />
      ))}
    </svg>
  )
}

const SCENES = {
  christmas: Christmas,
  halloween: Halloween,
  newyear: NewYear,
  valentine: () => <Hearts />,
  friendship: () => <Hearts friends />,
  mother: Mother,
  father: Father,
  kids: Kids,
  independence: Independence,
  brand: Brand,
}

export function WelcomeScene({ id }) {
  const Scene = SCENES[id] ?? Brand
  return <Scene />
}
