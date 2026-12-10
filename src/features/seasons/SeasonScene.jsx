import { seasonById } from './calendar'
import { Glyph } from './Glyph'
import { useSeason } from './seasonContext'
import styles from './Seasons.module.css'

// Escenas originales (SVG 240×130) para el pie del menú lateral, sobre el fondo azul noche de la marca.
// Clases de animación: tw (titila), bob (flota), sway (se mece), fly (vuela), rise (sube). Solo transform/opacity.

const Snow = () => (
  <g fill="#fff">
    {[[18, 14], [60, 8], [104, 22], [150, 10], [196, 18], [228, 6], [40, 40], [176, 44], [120, 50]].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r={i % 3 ? 1.4 : 2} className={styles.tw} style={{ '--d': `${i * 0.4}s` }} opacity=".8" />
    ))}
  </g>
)

function Christmas({ year }) {
  return (
    <>
      <Snow />
      <path d="M0 112q60-18 120-6t120-8v32H0z" fill="#E8EFFA" />
      <path d="M0 120q70-10 130-2t110-6v18H0z" fill="#fff" />
      {/* Árbol */}
      <g>
        <rect x="167" y="96" width="10" height="14" fill="#7C4A1E" />
        <path d="M172 20l26 40h-10l16 22h-12l14 18h-68l14-18h-12l16-22h-10z" fill="#15803D" />
        <path d="M172 20l26 40h-10l16 22h-12l14 18h-34z" fill="#166534" opacity=".55" />
        {[[160, 58, '#DC2626'], [184, 70, '#F5C542'], [168, 84, '#2F7BFF'], [190, 92, '#DC2626'], [152, 94, '#F5C542'], [176, 48, '#2F7BFF']].map(([x, y, c], i) => (
          <circle key={i} cx={x} cy={y} r="3.2" fill={c} className={styles.tw} style={{ '--d': `${i * 0.3}s` }} />
        ))}
        <path d="M172 9l2.6 5.4 6 .7-4.4 4 1.2 5.9-5.4-3-5.4 3 1.2-5.9-4.4-4 6-.7z" fill="#F5C542" className={styles.tw} />
      </g>
      {/* Regalos */}
      <g>
        <rect x="200" y="98" width="20" height="16" rx="2" fill="#DC2626" />
        <rect x="208" y="98" width="4" height="16" fill="#F5C542" />
        <rect x="198" y="94" width="24" height="5" rx="1.5" fill="#B91C1C" />
        <rect x="140" y="102" width="16" height="12" rx="2" fill="#2F7BFF" />
        <rect x="146" y="102" width="4" height="12" fill="#fff" />
        <rect x="222" y="104" width="14" height="10" rx="2" fill="#16A34A" />
        <rect x="227" y="104" width="4" height="10" fill="#F5C542" />
      </g>
      {/* Papá Noel */}
      <g className={styles.bob}>
        <ellipse cx="96" cy="104" rx="20" ry="16" fill="#DC2626" />
        <rect x="76" y="100" width="40" height="5" fill="#111827" />
        <rect x="92" y="99" width="8" height="7" rx="1" fill="#F5C542" />
        <circle cx="96" cy="78" r="12" fill="#FCD9B6" />
        <path d="M84 80q12 22 24 0q-3 8-12 8t-12-8z" fill="#fff" />
        <path d="M84 75q12-26 26-4l-26 4z" fill="#DC2626" />
        <path d="M84 75h26" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        <circle cx="112" cy="69" r="3.4" fill="#fff" />
        <circle cx="92" cy="79" r="1.3" fill="#111827" />
        <circle cx="100" cy="79" r="1.3" fill="#111827" />
        <circle cx="96" cy="83" r="1.8" fill="#F87171" />
        {/* Saco de regalos */}
        <path d="M112 100q14-14 20 2t-8 12h-14z" fill="#A16207" />
        <path d="M118 92l4-6 4 6" stroke="#F5C542" strokeWidth="2" fill="none" />
      </g>
      {/* Reno */}
      <g className={styles.sway} style={{ '--o': '36px 110px' }}>
        <ellipse cx="34" cy="98" rx="16" ry="9" fill="#92400E" />
        <rect x="22" y="104" width="4" height="12" rx="2" fill="#78350F" />
        <rect x="42" y="104" width="4" height="12" rx="2" fill="#78350F" />
        <path d="M46 94l6-14" stroke="#92400E" strokeWidth="7" strokeLinecap="round" />
        <ellipse cx="56" cy="78" rx="7" ry="6" fill="#92400E" />
        <circle cx="62" cy="79" r="3" fill="#DC2626" className={styles.tw} />
        <circle cx="55" cy="76" r="1.2" fill="#111827" />
        <path d="M52 73l-4-10m2 4l-5-2M58 72l2-11m-1 4l5-3" stroke="#D6B48A" strokeWidth="2" strokeLinecap="round" fill="none" />
      </g>
      <text x="8" y="30" className={styles.sceneTitle}>
        Feliz Navidad
      </text>
      <text x="8" y="44" className={styles.sceneSub}>
        y próspero {year + 1}
      </text>
    </>
  )
}

function NewYear({ year }) {
  const burst = (x, y, c, d, r = 18) => (
    <g key={`${x}-${y}`} className={styles.burst} style={{ '--d': d, '--o': `${x}px ${y}px` }}>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6
        return <line key={i} x1={x + Math.cos(a) * 4} y1={y + Math.sin(a) * 4} x2={x + Math.cos(a) * r} y2={y + Math.sin(a) * r} stroke={c} strokeWidth="2" strokeLinecap="round" />
      })}
    </g>
  )
  return (
    <>
      {burst(46, 32, '#F5C542', '0s')}
      {burst(190, 26, '#5FA8FF', '.8s', 20)}
      {burst(128, 44, '#FB7185', '1.6s', 14)}
      <path d="M0 130V92h16V76h14v16h10V64h18v28h12V80h20v50zM120 130V86h14V70h18v22h12V58h16v34h12V78h22v52z" fill="#0A1228" />
      {[[8, 100], [22, 84], [46, 72], [52, 96], [84, 88], [128, 92], [140, 78], [172, 66], [180, 96], [208, 86], [226, 98]].map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="3" height="4" fill="#F5C542" className={styles.tw} style={{ '--d': `${i * 0.25}s` }} opacity=".85" />
      ))}
      <text x="120" y="122" textAnchor="middle" className={styles.sceneBig}>
        {year}
      </text>
      <text x="8" y="18" className={styles.sceneTitle}>
        ¡Feliz Año Nuevo!
      </text>
    </>
  )
}

function Halloween() {
  return (
    <>
      <circle cx="196" cy="34" r="22" fill="#FDE68A" />
      <circle cx="204" cy="28" r="22" fill="#0A1228" opacity=".25" />
      {[[40, 30], [120, 18], [160, 52]].map(([x, y], i) => (
        <g key={i} className={styles.fly} style={{ '--d': `${i * 1.2}s` }}>
          <g transform={`translate(${x} ${y})`}>
            <Glyph kind="bat" color="#A78BFA" size={26} />
          </g>
        </g>
      ))}
      <path d="M0 108q50-30 110-8t130-14v44H0z" fill="#3B0764" />
      <path d="M0 118q60-12 120-4t120-6v22H0z" fill="#581C87" />
      <path d="M214 86v-26m0 8l-10-8m10 14l12-10m-12 2l-6-12" stroke="#1E1B4B" strokeWidth="3" strokeLinecap="round" />
      <g transform="translate(24 84)">
        <Glyph kind="pumpkin" color="#F97316" size={34} />
      </g>
      <g transform="translate(70 92)">
        <Glyph kind="pumpkin" color="#FB923C" size={26} />
      </g>
      <g className={styles.bob} transform="translate(150 70)">
        <Glyph kind="ghost" size={40} />
      </g>
      <path d="M0 0l40 0M0 0l30 26M0 0l0 40M0 12q10 4 14 -1M0 24q16 6 24 -4" stroke="#C9D1DD" strokeOpacity=".4" fill="none" />
      <text x="8" y="58" className={styles.sceneTitle}>
        ¡Feliz Halloween!
      </text>
    </>
  )
}

function Independence() {
  return (
    <>
      <g className={styles.wave} style={{ '--o': '60px 40px' }}>
        <rect x="60" y="14" width="3" height="104" fill="#C9D1DD" />
        <path d="M63 16q30-8 60 0t60 0v24q-30 8-60 0t-60 0z" fill="#FCD116" />
        <path d="M63 40q30-8 60 0t60 0v12q-30 8-60 0t-60 0z" fill="#003893" />
        <path d="M63 52q30-8 60 0t60 0v12q-30 8-60 0t-60 0z" fill="#CE1126" />
      </g>
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M${i * 20} 92l10 14 10-14z`} fill={['#FCD116', '#003893', '#CE1126'][i % 3]} className={styles.sway} style={{ '--o': `${i * 20 + 10}px 92px`, '--d': `${i * 0.2}s` }} />
      ))}
      <path d="M0 92q120 8 240 0" stroke="#C9D1DD" strokeOpacity=".5" fill="none" />
      <text x="8" y="124" className={styles.sceneTitle}>
        ¡Viva Colombia!
      </text>
    </>
  )
}

function Hearts({ title, sub }) {
  return (
    <>
      {[[30, 40, 36, '#F43F5E'], [70, 20, 24, '#FB7185'], [184, 30, 30, '#E11D48'], [212, 70, 20, '#FDA4AF'], [150, 64, 18, '#F472B6']].map(([x, y, s, c], i) => (
        <g key={i} className={styles.rise} style={{ '--d': `${i * 0.6}s` }}>
          <g transform={`translate(${x} ${y})`}>
            <Glyph kind="heart" color={c} size={s} />
          </g>
        </g>
      ))}
      <g className={styles.bob} transform="translate(96 46)">
        <Glyph kind="envelope" color="#E11D48" size={48} />
      </g>
      <text x="8" y="112" className={styles.sceneTitle}>
        {title}
      </text>
      <text x="8" y="125" className={styles.sceneSub}>
        {sub}
      </text>
    </>
  )
}

function Mother() {
  return (
    <>
      <path d="M100 118h40l-6-30h-28z" fill="#C084FC" />
      <path d="M106 88h28" stroke="#fff" strokeOpacity=".5" strokeWidth="2" />
      {[[104, 28, '#EC4899', 34], [130, 22, '#F9A8D4', 30], [88, 50, '#C084FC', 26], [140, 48, '#FB7185', 28], [116, 46, '#F472B6', 24]].map(([x, y, c, s], i) => (
        <g key={i}>
          <path d={`M${x + s / 2} ${y + s / 2}L120 90`} stroke="#16A34A" strokeWidth="2" />
          <g className={styles.sway} style={{ '--o': `${x + s / 2}px ${y + s / 2}px`, '--d': `${i * 0.4}s` }}>
            <g transform={`translate(${x} ${y})`}>
              <Glyph kind="flower" color={c} size={s} />
            </g>
          </g>
        </g>
      ))}
      {[[30, 40], [200, 30], [210, 80]].map(([x, y], i) => (
        <g key={i} className={styles.rise} style={{ '--d': `${i * 0.7}s` }}>
          <g transform={`translate(${x} ${y})`}>
            <Glyph kind="heart" color="#F9A8D4" size={18} />
          </g>
        </g>
      ))}
      <text x="8" y="112" className={styles.sceneTitle}>
        Feliz mes, mamá
      </text>
    </>
  )
}

function Father() {
  return (
    <>
      <g className={styles.sway} style={{ '--o': '60px 20px' }}>
        <g transform="translate(36 14)">
          <Glyph kind="tie" color="#1E6BFF" size={52} />
        </g>
      </g>
      <g className={styles.bob} transform="translate(150 20)">
        <Glyph kind="hat" color="#4C576A" size={56} />
      </g>
      <g transform="translate(110 60)">
        <rect x="0" y="0" width="34" height="36" rx="5" fill="#F4F7FB" />
        <path d="M34 8q12 0 12 10t-12 10" stroke="#F4F7FB" strokeWidth="4" fill="none" />
        <text x="17" y="24" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0B3FD9">
          PAPÁ
        </text>
      </g>
      {[[20, 80], [92, 30], [212, 96]].map(([x, y], i) => (
        <g key={i} className={styles.tw} style={{ '--d': `${i * 0.5}s` }}>
          <g transform={`translate(${x} ${y})`}>
            <Glyph kind="star" color="#F59E0B" size={16} />
          </g>
        </g>
      ))}
      <text x="8" y="122" className={styles.sceneTitle}>
        Feliz mes, papá
      </text>
    </>
  )
}

function Kids() {
  return (
    <>
      <circle cx="206" cy="26" r="16" fill="#FCD34D" />
      <g stroke="#FCD34D" strokeWidth="2" strokeLinecap="round" className={styles.spin} style={{ '--o': '206px 26px' }}>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4
          return <line key={i} x1={206 + Math.cos(a) * 21} y1={26 + Math.sin(a) * 21} x2={206 + Math.cos(a) * 27} y2={26 + Math.sin(a) * 27} />
        })}
      </g>
      <g className={styles.bob}>
        <g transform="translate(40 10)">
          <Glyph kind="kite" color="#22C55E" size={44} />
        </g>
      </g>
      {[[110, 36, '#EC4899'], [134, 26, '#3B82F6'], [158, 40, '#F59E0B']].map(([x, y, c], i) => (
        <g key={i} className={styles.rise} style={{ '--d': `${i * 0.5}s` }}>
          <g transform={`translate(${x} ${y})`}>
            <Glyph kind="balloon" color={c} size={34} />
          </g>
        </g>
      ))}
      <path d="M0 112q60-10 120 0t120-4v22H0z" fill="#16A34A" opacity=".85" />
      <text x="8" y="124" className={styles.sceneTitle}>
        ¡Feliz Día del Niño!
      </text>
    </>
  )
}

const SCENES = {
  christmas: Christmas,
  newyear: NewYear,
  halloween: Halloween,
  independence: Independence,
  valentine: () => <Hearts title="Feliz San Valentín" sub="Con cariño, NexMarket" />,
  friendship: () => <Hearts title="Amor y Amistad" sub="Celebra con los tuyos" />,
  mother: Mother,
  father: Father,
  kids: Kids,
}

/**
 * Ilustración de una temporada (pie del menú lateral, ingreso y galería de Nexoon › Temporadas).
 * Sin `seasonId` muestra la vigente y respeta la decoración apagada y el POS; con `seasonId` siempre se dibuja.
 */
export function SeasonScene({ className, seasonId }) {
  const { season, decor, still } = useSeason()
  const id = seasonId ?? season?.id
  // En el POS no se muestra: nada que distraiga al cajero
  if (!id || (!seasonId && (!decor || still))) return null
  const Scene = SCENES[id]
  const s = seasonById(id)
  return (
    <div className={`${styles.scene} ${className ?? ''}`} role="img" aria-label={s?.greeting}>
      <svg viewBox="0 0 240 130" preserveAspectRatio="xMidYMax meet">
        <Scene year={new Date().getFullYear()} />
      </svg>
    </div>
  )
}
