import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { prefs } from '../../lib/session'
import { useAuth } from '../auth/AuthContext'
import { useSeasonConfig } from './api'
import { fadeOutMelody, playBrandChime, playMelody } from './player'
import { useSeason } from './seasonContext'
import { takeWelcome } from './welcome'
import { WelcomeScene } from './WelcomeScenes'
import w from './Welcome.module.css'

// Animación de bienvenida al iniciar sesión (decisión del usuario 10/12/2026): ~5 s con la canción de la temporada,
// o la escena de NexMarket fuera de temporada. Solo justo después del login; se salta con un clic o una tecla.
const SEASON_MS = 5500
const BRAND_MS = 4800
const STILL_MS = 2200

const TEXTS = {
  halloween: { title: 'Algo te observa esta noche…', sub: (n) => `Bienvenido, ${n}… si te atreves.`, message: 'La bruja ya preparó su hechizo: que tus ventas sean puro dulce.' },
  brand: { title: 'Todo listo para vender', sub: (n) => `Bienvenido, ${n}`, message: 'Tu negocio, tus ventas y tus números en un solo lugar.' },
}

export function WelcomeIntro() {
  const [pending] = useState(takeWelcome)
  const [scene, setScene] = useState(null) // id de escena mientras se muestra
  const { user } = useAuth()
  const { season, decor, sound, config } = useSeason()
  const { isPlaceholderData } = useSeasonConfig()
  const reduce = useReducedMotion()
  const started = useRef(false)
  const [waited, setWaited] = useState(false)

  // La configuración de Nexoon (temporada forzada/apagada) puede tardar un instante: se espera hasta 1,2 s
  useEffect(() => {
    if (!pending) return undefined
    const t = setTimeout(() => setWaited(true), 1200)
    return () => clearTimeout(t)
  }, [pending])

  const close = useCallback((fade = 0.9) => {
    fadeOutMelody(fade)
    setScene(null)
  }, [])

  useEffect(() => {
    if (!pending || started.current || (isPlaceholderData && !waited)) return
    started.current = true
    const id = season && decor ? season.id : 'brand'
    if (sound) {
      if (id === 'brand') playBrandChime()
      else {
        playMelody(id, { trackUrl: config?.tracks?.[id]?.url })
        // Ya sonó hoy: el sistema no la repite con el primer clic
        prefs.set('season.played', `${id}:${new Date().toLocaleDateString('en-CA')}`)
      }
    }
    setScene(id)
  }, [pending, isPlaceholderData, waited, season, decor, sound, config])

  // Cierre automático (en su propio efecto para sobrevivir al doble montaje de React en desarrollo)
  useEffect(() => {
    if (!scene) return undefined
    const t = setTimeout(() => close(0.9), reduce ? STILL_MS : scene === 'brand' ? BRAND_MS : SEASON_MS)
    return () => clearTimeout(t)
  }, [scene, reduce, close])

  useEffect(() => {
    if (!scene) return undefined
    const skip = () => close(0.5)
    const t = setTimeout(() => {
      window.addEventListener('keydown', skip)
      window.addEventListener('pointerdown', skip)
    }, 350)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointerdown', skip)
    }
  }, [scene, close])

  const name = (user?.fullName || user?.username || '').split(' ')[0]
  const text = TEXTS[scene] ?? {}
  const title = text.title ?? season?.greeting
  const sub = (text.sub ?? ((n) => `Bienvenido, ${n}`))(name)
  const message = text.message ?? season?.message
  const ms = reduce ? STILL_MS : scene === 'brand' ? BRAND_MS : SEASON_MS
  const kicker = scene === 'brand' ? 'NexMarket' : season?.name

  return (
    <AnimatePresence>
      {scene && (
        <motion.div
          className={w.overlay}
          data-scene={scene}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.55 } }}
          transition={{ duration: 0.35 }}
        >
          <div className={w.overlay__glow} aria-hidden="true" />
          <motion.div
            className={w.card}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.86, y: 28 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.06, filter: 'blur(6px)' }}
            transition={{ type: 'spring', stiffness: 210, damping: 22 }}
          >
            <div className={w.scene}>
              <WelcomeScene id={scene} />
            </div>
            <div className={w.body}>
              <motion.span className={w.kicker} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
                {kicker}
              </motion.span>
              <h2 className={w.title}>
                {String(title ?? '')
                  .split(' ')
                  .map((word, i) => (
                    <motion.span key={`${word}-${i}`} initial={reduce ? false : { opacity: 0, y: 18, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: 0.5 + i * 0.09, duration: 0.45 }}>
                      {word}
                    </motion.span>
                  ))}
              </h2>
              <motion.p className={w.sub} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.95 }}>
                {sub}
              </motion.p>
              {message && (
                <motion.p className={w.message} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}>
                  {message}
                </motion.p>
              )}
            </div>
            <div className={w.progress} aria-hidden="true">
              <span style={{ animationDuration: `${ms}ms` }} />
            </div>
            <span className={w.hint}>{scene === 'brand' ? 'Hecho por Nexoon · ' : ''}Haz clic o presiona una tecla para continuar</span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
