import { Glyph } from './Glyph'
import { GARLAND } from './decor'
import { useSeason } from './seasonContext'
import styles from './Seasons.module.css'

const COUNT = 26
const MOBILE = 12
// Adornos que brillan; las luces se encienden en secuencia (efecto de carrera)
const GLOWS = ['bulb', 'star', 'firework', 'pumpkin', 'heart', 'balloon']
// Cable con una curva por adorno (en celular se muestran menos adornos)
const wire = (n, bunting) => Array.from({ length: n }, (_, i) => `${i === 0 ? 'M0,1' : ''} Q${i * 10 + 5},${bunting ? 4 : 7} ${i * 10 + 10},1`).join(' ')

/** Guirnalda que cuelga del borde inferior de la barra superior; cada adorno se mece (quieta en el POS). */
export function Garland({ placement = 'topbar' }) {
  const { season, decor, still } = useSeason()
  if (!season || !decor) return null
  const items = GARLAND[season.id] ?? []
  const bunting = season.id === 'independence'
  return (
    <div className={styles.garland} data-placement={placement} data-still={still || undefined} data-bunting={bunting || undefined} aria-hidden="true">
      {[COUNT, MOBILE].map((n) => (
        <svg key={n} className={styles.garland__wire} data-n={n === MOBILE ? 'mobile' : 'desktop'} viewBox={`0 0 ${n * 10} 10`} preserveAspectRatio="none">
          <path d={wire(n, bunting)} fill="none" />
        </svg>
      ))}
      <div className={styles.garland__row}>
        {Array.from({ length: COUNT }, (_, i) => {
          const [kind, ci] = items[i % items.length]
          return (
            <span key={i} className={styles.garland__item} style={{ '--i': i, '--d': `${(i % 5) * 0.37}s` }}>
              <Glyph kind={kind} color={season.colors[ci % season.colors.length]} size={bunting ? 18 : 20} />
              {GLOWS.includes(kind) && <span className={styles.garland__glow} data-kind={kind} style={{ background: season.colors[ci % season.colors.length] }} />}
            </span>
          )
        })}
      </div>
    </div>
  )
}
