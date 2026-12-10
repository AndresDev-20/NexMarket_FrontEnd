import { forwardRef } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../../lib/cn'
import { Spinner } from '../Spinner/Spinner'
import styles from './Button.module.css'

/**
 * Botón base.
 * @param {'primary'|'secondary'|'ghost'|'subtle'|'danger'} variant
 * @param {'sm'|'md'|'lg'} size
 */
export const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    iconLeft,
    iconRight,
    iconOnly = false,
    block = false,
    type = 'button',
    className,
    children,
    ...props
  },
  ref,
) {
  const isDisabled = disabled || loading
  return (
    <motion.button
      ref={ref}
      type={type}
      className={cn(
        styles.button,
        styles[`button--${variant}`],
        styles[`button--${size}`],
        iconOnly && styles['button--icon'],
        block && styles['button--block'],
        loading && styles['button--loading'],
        className,
      )}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      // Se eleva al pasar el mouse y se hunde al presionar (solo transform: 60 fps)
      whileHover={isDisabled || variant === 'ghost' || iconOnly ? undefined : { y: -1.5 }}
      whileTap={isDisabled ? undefined : { scale: 0.97, y: 0 }}
      transition={{ duration: 0.12 }}
      {...props}
    >
      {loading && (
        <span className={styles.button__spinner} aria-hidden="true">
          <Spinner size={size === 'lg' ? 18 : 16} />
        </span>
      )}
      <span className={styles.button__content}>
        {iconLeft && <span className={cn(styles.button__icon, styles['button__icon--left'])}>{iconLeft}</span>}
        {children}
        {iconRight && <span className={cn(styles.button__icon, styles['button__icon--right'])}>{iconRight}</span>}
      </span>
    </motion.button>
  )
})
