import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'

const easeOutExpo = (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t))

/**
 * Contador animado para cifras del dashboard (CLAUDE.md §11.4).
 * Solo para MOSTRAR: el valor real viene formateado por `format` en cada cuadro.
 */
export function AnimatedNumber({ value, format = (n) => String(Math.round(n)), duration = 900, className }) {
  const reduce = useReducedMotion()
  const target = Number(value) || 0
  const [display, setDisplay] = useState(reduce ? target : 0)
  const fromRef = useRef(reduce ? target : 0)

  useEffect(() => {
    const from = fromRef.current
    if (reduce || typeof window.requestAnimationFrame !== 'function' || from === target) {
      fromRef.current = target
      setDisplay(target)
      return undefined
    }
    let frame
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration)
      const current = from + (target - from) * easeOutExpo(t)
      setDisplay(current)
      if (t < 1) frame = requestAnimationFrame(tick)
      else fromRef.current = target
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      fromRef.current = target
    }
  }, [target, duration, reduce])

  return (
    <span className={`nx-num ${className ?? ''}`} aria-label={format(target)}>
      <span aria-hidden="true">{format(display)}</span>
    </span>
  )
}
