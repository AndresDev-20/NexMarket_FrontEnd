import { HeroArt } from './HeroArt'
import { useSeason } from './seasonContext'
import h from './SeasonHero.module.css'

/**
 * Ilustración de la temporada como fondo suave de una página (Inicio). Decisión del usuario 10/12/2026: nada de
 * cuadro encima del contenido; la escena queda detrás, pálida y con poca animación. Sin temporada no se dibuja nada.
 */
export function SeasonBackdrop() {
  const { season, decor, still } = useSeason()
  if (!season || !decor || still) return null
  return (
    <div className={h.backdrop} data-season={season.id} aria-hidden="true">
      <HeroArt seasonId={season.id} className={h.backdrop__art} fit="xMaxYMax meet" />
    </div>
  )
}
