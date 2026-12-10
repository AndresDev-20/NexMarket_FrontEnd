import { Glyph } from './Glyph'
import { useSeason } from './seasonContext'
import styles from './Seasons.module.css'

const N = 16
// Pseudoaleatorio determinista: mismas posiciones en cada render (sin saltos)
const rnd = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
const KIND = { snow: 'snow', confetti: 'confetti', heart: 'heart', petal: 'petal', star: 'star', leaf: 'leaf' }

/** Partículas que caen despacio sobre el área de trabajo (no en el POS; sin movimiento reducido no se muestran). */
export function Particles() {
  const { season, decor, still } = useSeason()
  if (!season || !decor || still) return null
  const kind = KIND[season.particle] ?? 'star'
  return (
    <div className={styles.particles} aria-hidden="true">
      {Array.from({ length: N }, (_, i) => {
        const size = 8 + rnd(i, 1) * 10
        return (
          <span
            key={i}
            className={styles.particle}
            style={{ left: `${rnd(i, 2) * 100}%`, '--dur': `${14 + rnd(i, 3) * 14}s`, '--delay': `${-rnd(i, 4) * 28}s`, '--sway': `${(rnd(i, 5) - 0.5) * 120}px`, '--spin': `${(rnd(i, 6) - 0.5) * 720}deg` }}
          >
            <Glyph kind={kind} color={kind === 'snow' ? '#9DBBF0' : season.colors[i % season.colors.length]} size={size} />
          </span>
        )
      })}
    </div>
  )
}
