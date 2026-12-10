import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { prefs } from '../../lib/session'
import { useAuth } from '../auth/AuthContext'
import { useSeasonConfig } from './api'
import { seasonById, seasonFor } from './calendar'
import { isPlaying, playMelody } from './player'
import { SeasonContext } from './seasonContext'

const today = () => new Date().toLocaleDateString('en-CA')

/** En desarrollo se puede forzar una temporada con ?temporada=christmas|halloween|… (o «ninguna»). */
function devOverride(search) {
  if (!import.meta.env.DEV) return undefined
  try {
    const q = new URLSearchParams(search).get('temporada')
    if (q) window.sessionStorage.setItem('nx.season.dev', q)
    const v = q ?? window.sessionStorage.getItem('nx.season.dev')
    if (!v) return undefined
    return v === 'ninguna' ? null : seasonById(v)
  } catch {
    return undefined
  }
}

/** Temporada que dicta la configuración de Nexoon: automática por fecha, forzada o apagada. */
function fromConfig(config) {
  if (config?.mode === 'off') return null
  if (config?.mode === 'forced') return seasonById(config.forcedSeason)
  return seasonFor()
}

/**
 * Temporada vigente + preferencias de este equipo (decoración y música).
 * Orden: vista previa del equipo de Nexoon (solo en su navegador) → configuración de Nexoon → fecha.
 * La música suena sola una vez al día por temporada, después del primer clic o tecla (los navegadores no permiten
 * sonido antes), nunca en el punto de venta. Si se subió una canción propia, suena esa.
 */
export function SeasonProvider({ children }) {
  const { pathname, search } = useLocation()
  const { isPlatform } = useAuth()
  const { data: config } = useSeasonConfig()
  const [preview, setPreviewState] = useState(() => prefs.get('season.preview', null))
  const [decor, setDecorState] = useState(() => prefs.get('season.decor', true))
  const [sound, setSoundState] = useState(() => prefs.get('season.sound', true))
  const still = pathname.startsWith('/pos')

  const forced = devOverride(search)
  const previewing = isPlatform && preview ? preview : null
  let season = fromConfig(config)
  if (previewing) season = previewing === 'none' ? null : seasonById(previewing)
  if (forced !== undefined && !previewing) season = forced
  const tracks = config?.tracks
  const trackUrl = season ? (tracks?.[season.id]?.url ?? null) : null

  const setDecor = useCallback((v) => {
    prefs.set('season.decor', v)
    setDecorState(v)
  }, [])
  const setSound = useCallback((v) => {
    prefs.set('season.sound', v)
    setSoundState(v)
  }, [])
  /** Vista previa solo en este navegador: id de temporada, 'none' (sin decoración) o null (volver a lo configurado). */
  const setPreview = useCallback((v) => {
    prefs.set('season.preview', v)
    setPreviewState(v)
  }, [])
  const playSeason = useCallback((id) => playMelody(id, { trackUrl: tracks?.[id]?.url }), [tracks])
  const play = useCallback(() => season && playSeason(season.id), [season, playSeason])

  useEffect(() => {
    if (!season || !decor || !sound || still) return undefined
    const key = `${season.id}:${today()}`
    if (prefs.get('season.played') === key) return undefined
    const onFirst = () => {
      cleanup()
      // Se revisa en el momento del clic: la bienvenida pudo tocarla ya (y ese clic es el que la salta)
      if (prefs.get('season.played') === key || isPlaying()) return
      prefs.set('season.played', key)
      playMelody(season.id, { trackUrl })
    }
    const cleanup = () => {
      window.removeEventListener('pointerdown', onFirst)
      window.removeEventListener('keydown', onFirst)
    }
    window.addEventListener('pointerdown', onFirst)
    window.addEventListener('keydown', onFirst)
    return cleanup
  }, [season, decor, sound, still, trackUrl])

  // Tono de la temporada disponible para toda la interfaz (barra superior, banner)
  useEffect(() => {
    const root = document.documentElement
    if (season && decor) {
      root.dataset.season = season.id
      root.style.setProperty('--nx-season-1', season.colors[0])
      root.style.setProperty('--nx-season-2', season.colors[1] ?? season.colors[0])
    } else {
      delete root.dataset.season
      root.style.removeProperty('--nx-season-1')
      root.style.removeProperty('--nx-season-2')
    }
  }, [season, decor])

  const value = useMemo(
    () => ({ season, decor, sound, setDecor, setSound, play, playSeason, still, config, preview: previewing, setPreview }),
    [season, decor, sound, setDecor, setSound, play, playSeason, still, config, previewing, setPreview],
  )
  return <SeasonContext.Provider value={value}>{children}</SeasonContext.Provider>
}
