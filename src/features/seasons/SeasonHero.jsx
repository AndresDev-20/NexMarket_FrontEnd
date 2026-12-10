import { useState } from 'react'
import { motion } from 'motion/react'
import { Play, X } from 'lucide-react'
import { prefs } from '../../lib/session'
import { seasonById } from './calendar'
import { GARLAND } from './decor'
import { Glyph } from './Glyph'
import { HeroArt } from './HeroArt'
import { stopMelody, usePlaying } from './player'
import { useSeason } from './seasonContext'
import h from './SeasonHero.module.css'

const LIGHT = ['valentine', 'friendship', 'mother', 'kids']
const hiddenKey = (id) => `${id}:${new Date().getFullYear()}`

/** Indicador de «está sonando». */
export const Equalizer = () => (
  <span className={h.eq} aria-hidden="true">
    <i />
    <i />
    <i />
  </span>
)

/**
 * Banner grande de la temporada. En el Inicio se puede cerrar (no vuelve en esa temporada de este año, en este equipo).
 * Con `seasonId` muestra esa temporada (galería de Nexoon › Temporadas) aunque la decoración esté apagada.
 */
export function SeasonHero({ seasonId, dismissible = false }) {
  const { season: current, decor, still, playSeason } = useSeason()
  const playing = usePlaying()
  const [hidden, setHidden] = useState(() => prefs.get('season.banner', null))
  const season = seasonId ? seasonById(seasonId) : current
  if (!season || (!seasonId && (!decor || still))) return null
  if (dismissible && hidden === hiddenKey(season.id)) return null
  const [kind, ci] = (GARLAND[season.id] ?? [['star', 0]])[0]
  const isPlaying = playing === season.id
  const dismiss = () => {
    prefs.set('season.banner', hiddenKey(season.id))
    setHidden(hiddenKey(season.id))
  }
  return (
    <motion.section
      className={h.hero}
      data-season={season.id}
      data-tone={LIGHT.includes(season.id) ? 'light' : 'dark'}
      initial={{ opacity: 0, y: 14, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
      aria-label={season.greeting}
    >
      <div className={h.hero__text}>
        <span className={h.hero__chip}>
          <Glyph kind={kind} color={season.colors[ci % season.colors.length]} size={18} /> Temporada · {season.name}
        </span>
        <h2 className={h.hero__title}>{season.greeting}</h2>
        <p className={h.hero__msg}>{season.message}</p>
        <div className={h.hero__actions}>
          <button type="button" className={h.hero__btn} onClick={() => (isPlaying ? stopMelody() : playSeason(season.id))}>
            <span className={h.hero__btnIcon}>{isPlaying ? <Equalizer /> : <Play size={13} fill="currentColor" />}</span>
            {isPlaying ? 'Sonando… toca para detener' : 'Escuchar la música'}
          </button>
        </div>
      </div>
      <HeroArt seasonId={season.id} className={h.hero__art} />
      {dismissible && (
        <button type="button" className={h.hero__close} onClick={dismiss} aria-label="Ocultar el banner de temporada">
          <X size={16} />
        </button>
      )}
    </motion.section>
  )
}
