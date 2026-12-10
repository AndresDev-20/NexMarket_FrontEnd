// Tokens de movimiento para Motion (espejo de --nx-dur-* y --nx-ease en tokens.css).
// Regla: animar solo transform y opacity (CLAUDE.md §11.4).

export const EASE = [0.2, 0.8, 0.2, 1]

export const DURATION = { fast: 0.12, base: 0.2, slow: 0.32 }

/** Resorte suave para modales, drawers y elementos que "aterrizan". */
export const SPRING = { type: 'spring', stiffness: 380, damping: 32, mass: 0.9 }
export const SPRING_SOFT = { type: 'spring', stiffness: 220, damping: 28 }

/** Transición de página: fade + 8 px. */
export const pageVariants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATION.slow, ease: EASE } },
  exit: { opacity: 0, y: -4, transition: { duration: DURATION.fast, ease: EASE } },
}

/** Contenedor con hijos escalonados (KPIs, tarjetas). */
export const staggerContainer = (stagger = 0.05, delay = 0) => ({
  initial: {},
  animate: { transition: { staggerChildren: stagger, delayChildren: delay } },
})

export const fadeUp = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATION.slow, ease: EASE } },
}

export const fadeIn = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: DURATION.base, ease: EASE } },
}

export const scaleIn = {
  initial: { opacity: 0, scale: 0.96 },
  animate: { opacity: 1, scale: 1, transition: SPRING },
  exit: { opacity: 0, scale: 0.97, transition: { duration: DURATION.fast, ease: EASE } },
}
