import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { prefs } from '../../lib/session'
import { seasonById, seasonFor } from './calendar'
import { playMelody } from './player'
import { SeasonContext } from './seasonContext'

const today = () => new Date().toLocaleDateString('en-CA')

/** En desarrollo se puede forzar una temporada con ?temporada=navidad|halloween|… (o «ninguna»). */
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

/**
 * Temporada vigente + preferencias del usuario en este equipo (decoración y música).
 * La melodía suena sola una vez al día por temporada, después del primer clic o tecla (los navegadores no
 * permiten sonido antes), nunca en el punto de venta.
 */
export function SeasonProvider({ children }) {
  const { pathname, search } = useLocation()
  const forced = devOverride(search)
  const season = forced === undefined ? seasonFor() : forced
  const [decor, setDecorState] = useState(() => prefs.get('season.decor', true))
  const [sound, setSoundState] = useState(() => prefs.get('season.sound', true))
  const still = pathname.startsWith('/pos')

  const setDecor = useCallback((v) => {
    prefs.set('season.decor', v)
    setDecorState(v)
  }, [])
  const setSound = useCallback((v) => {
    prefs.set('season.sound', v)
    setSoundState(v)
  }, [])
  const play = useCallback(() => season && playMelody(season.id), [season])

  useEffect(() => {
    if (!season || !decor || !sound || still) return undefined
    const key = `${season.id}:${today()}`
    if (prefs.get('season.played') === key) return undefined
    const onFirst = () => {
      prefs.set('season.played', key)
      playMelody(season.id)
      cleanup()
    }
    const cleanup = () => {
      window.removeEventListener('pointerdown', onFirst)
      window.removeEventListener('keydown', onFirst)
    }
    window.addEventListener('pointerdown', onFirst)
    window.addEventListener('keydown', onFirst)
    return cleanup
  }, [season, decor, sound, still])

  const value = useMemo(() => ({ season, decor, sound, setDecor, setSound, play, still }), [season, decor, sound, setDecor, setSound, play, still])
  return <SeasonContext.Provider value={value}>{children}</SeasonContext.Provider>
}
