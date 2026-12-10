import * as Dialog from '@radix-ui/react-dialog'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Check, ShieldCheck, X } from 'lucide-react'
import { cn } from '../../../lib/cn'
import { DURATION, EASE, SPRING } from '../../motion'
import { Skeleton } from '../Skeleton/Skeleton'
import { focusFirstField } from '../../focusFirstField'
import styles from './StudioDialog.module.css'

/**
 * Ventana central para formularios de creación/edición (patrón del sistema: nunca paneles laterales).
 * Columna de marca con vista previa en vivo y pasos/secciones; contenido con transición entre pasos.
 * En móvil ocupa toda la pantalla y los pasos pasan a una fila deslizable.
 *
 * @param {object} p
 * @param {boolean} p.open
 * @param {(open:boolean)=>void} p.onOpenChange
 * @param {string} p.kicker            etiqueta superior de la columna ("Nuevo proveedor")
 * @param {React.ReactNode} p.kickerIcon
 * @param {React.ReactNode} p.preview  vista previa (usa <StudioPreview>)
 * @param {{key:string,label:string,hint?:string,icon?:any}[]} p.steps
 * @param {string} p.step              paso actual
 * @param {(key:string)=>void} p.onStepChange
 * @param {boolean} p.wizard           numerados con progreso ("Paso 2 de 4"); si no, secciones libres
 * @param {Set<string>} p.done         pasos completados (check verde)
 * @param {Set<string>} p.errors       pasos con errores (anillo rojo)
 * @param {number} p.direction         1 adelante, -1 atrás (dirección de la transición)
 */
export function StudioDialog({
  open,
  onOpenChange,
  kicker,
  kickerIcon,
  preview,
  steps = [],
  step,
  onStepChange,
  wizard = false,
  done,
  errors,
  direction = 1,
  eyebrow,
  title,
  description,
  footer,
  asideNote = 'Cada cambio queda registrado en la auditoría.',
  loading = false,
  children,
  layer = 'base',
}) {
  const reduce = useReducedMotion()
  const index = Math.max(0, steps.findIndex((x) => x.key === step))
  const showSteps = steps.length > 1
  const slide = reduce ? {} : { initial: { opacity: 0, x: direction * 28 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: direction * -28 } }
  const kickerText = eyebrow ?? (showSteps ? (wizard ? `Paso ${index + 1} de ${steps.length}` : steps[index]?.label) : null)

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div className={cn(styles.overlay, styles[`overlay--${layer}`])} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: DURATION.slow, ease: EASE }} />
            </Dialog.Overlay>
            <div className={cn(styles.viewport, styles[`viewport--${layer}`])}>
              <Dialog.Content asChild forceMount onInteractOutside={(e) => e.preventDefault()} onOpenAutoFocus={focusFirstField} aria-describedby={undefined}>
                <motion.div
                  className={styles.studio}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 28 }}
                  animate={{ opacity: 1, scale: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 30, mass: 0.9 } }}
                  exit={{ opacity: 0, scale: 0.96, y: 12, transition: { duration: DURATION.base, ease: EASE } }}
                >
                  <aside className={styles.aside}>
                    <div className={styles.aside__glow} aria-hidden="true" />
                    <div className={styles.aside__grid} aria-hidden="true" />
                    {kicker && (
                      <div className={styles.aside__brand}>
                        {kickerIcon}
                        <span>{kicker}</span>
                      </div>
                    )}
                    {preview}
                    {showSteps && (
                      <nav className={cn(styles.steps, steps.length > 5 && styles['steps--dense'])} aria-label={wizard ? 'Pasos' : 'Secciones'}>
                        {steps.map((x, i) => {
                          const Icon = x.icon
                          const on = x.key === step
                          const ok = wizard && done?.has(x.key) && i < index
                          return (
                            <button key={x.key} type="button" className={cn(styles.stepBtn, on && styles['stepBtn--on'])} onClick={() => onStepChange?.(x.key)} aria-current={on ? 'step' : undefined}>
                              {on && <motion.span layoutId="nx-studio-step" className={styles.stepBtn__bg} transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                              <span className={cn(styles.stepBtn__dot, ok && styles['stepBtn__dot--done'], errors?.has(x.key) && styles['stepBtn__dot--error'])}>
                                {ok ? <Check size={14} strokeWidth={3} /> : wizard || !Icon ? i + 1 : <Icon size={15} />}
                              </span>
                              <span className={styles.stepBtn__text}>
                                <strong>{x.label}</strong>
                                {x.hint && <small>{x.hint}</small>}
                              </span>
                            </button>
                          )
                        })}
                      </nav>
                    )}
                    {asideNote && (
                      <p className={styles.aside__foot}>
                        <ShieldCheck size={14} /> {asideNote}
                      </p>
                    )}
                  </aside>

                  <section className={styles.main}>
                    <header className={styles.head}>
                      <div className={styles.head__text}>
                        {kickerText && <small>{kickerText}</small>}
                        <Dialog.Title className={styles.head__title}>{title}</Dialog.Title>
                        {description && <p>{description}</p>}
                      </div>
                      <Dialog.Close className={styles.head__close} aria-label="Cerrar">
                        <X size={18} />
                      </Dialog.Close>
                    </header>
                    {wizard && showSteps && (
                      <div className={styles.progress} aria-hidden="true">
                        <motion.span className={styles.progress__bar} initial={false} animate={{ scaleX: (index + 1) / steps.length }} transition={SPRING} />
                      </div>
                    )}
                    <div className={styles.body}>
                      {loading ? (
                        <div className={styles.loading} aria-busy="true">
                          <Skeleton height={44} />
                          <Skeleton height={44} />
                          <Skeleton height={44} />
                          <Skeleton height={96} radius={16} />
                        </div>
                      ) : (
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.div key={step ?? 'only'} {...slide} transition={{ duration: 0.24, ease: EASE }}>
                            {children}
                          </motion.div>
                        </AnimatePresence>
                      )}
                    </div>
                    {footer && <footer className={styles.foot}>{footer}</footer>}
                  </section>
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}

/**
 * Vista previa viva para la columna de marca.
 * @param {{ media?: React.ReactNode, mediaStyle?: object, title?: string, placeholder: string, subtitle?: string,
 *   highlight?: { label: string, value: React.ReactNode, badge?: string, tone?: 'good'|'ok'|'low'|'loss'|'info' },
 *   chips?: { key: string, label: React.ReactNode, icon?: React.ReactNode, accent?: boolean }[] }} p
 */
export function StudioPreview({ media, mediaStyle, title, placeholder, subtitle, highlight, chips = [] }) {
  return (
    <div className={styles.preview}>
      <motion.span layout className={styles.preview__thumb} style={mediaStyle}>
        {media}
      </motion.span>
      <div className={styles.preview__text}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.strong key={title || 'empty'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: DURATION.base, ease: EASE }}>
            {title || placeholder}
          </motion.strong>
        </AnimatePresence>
        {subtitle && <small>{subtitle}</small>}
      </div>
      {highlight && (
        <div className={styles.preview__price}>
          <small>{highlight.label}</small>
          <motion.strong key={String(highlight.value)} className="nx-num" initial={{ opacity: 0.4, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={SPRING}>
            {highlight.value}
          </motion.strong>
          {highlight.badge && <span className={cn(styles.preview__badge, styles[`preview__badge--${highlight.tone ?? 'info'}`])}>{highlight.badge}</span>}
        </div>
      )}
      {chips.length > 0 && (
        <div className={styles.preview__chips}>
          <AnimatePresence initial={false}>
            {chips.map((c) => (
              <motion.span key={c.key} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className={cn(styles.chip, c.accent && styles['chip--accent'])}>
                {c.icon}
                {c.label}
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}

/** Bloque con ícono, título y acciones dentro de un paso. */
export function StudioSection({ icon, title, text, actions, children }) {
  return (
    <section className={styles.block}>
      <header className={styles.block__head}>
        {icon && <span className={styles.block__icon}>{icon}</span>}
        <div className={styles.block__titles}>
          <h4>{title}</h4>
          {text && <p>{text}</p>}
        </div>
        {actions && <div className={styles.block__actions}>{actions}</div>}
      </header>
      {children}
    </section>
  )
}

/** Separador flexible para el pie (empuja los botones a la derecha). */
export function StudioSpacer() {
  return <span className={styles.foot__spacer} />
}

/**
 * Cifras destacadas de una ficha (modo ver): [{ key, label, value, hint?, icon?, tone? ('good'|'low'|'loss'|'info') }].
 */
export function StudioTiles({ items }) {
  return (
    <div className={styles.tiles}>
      {items.map((t, i) => (
        <motion.div key={t.key} className={cn(styles.tile, t.tone && styles[`tile--${t.tone}`])} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.28, ease: EASE } }}>
          {t.icon && <span className={styles.tile__icon}>{t.icon}</span>}
          <small>{t.label}</small>
          <strong className="nx-num">{t.value}</strong>
          {t.hint && <span className={styles.tile__hint}>{t.hint}</span>}
        </motion.div>
      ))}
    </div>
  )
}

/** Datos en dos columnas (etiqueta / valor) para el modo ver. Omite los vacíos. */
export function StudioFacts({ items }) {
  const shown = items.filter((x) => x.value !== null && x.value !== undefined && x.value !== '')
  return (
    <dl className={styles.facts}>
      {shown.map((x) => (
        <div key={x.label} className={cn(styles.fact, x.wide && styles['fact--wide'])}>
          <dt>{x.label}</dt>
          <dd>{x.value}</dd>
        </div>
      ))}
    </dl>
  )
}
