import { forwardRef, useState } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../../lib/cn'
import { Field } from '../Field/Field'
import styles from './PinInput.module.css'

/**
 * PIN numérico de N dígitos. Es UN input real (accesible, pegar funciona, teclado numérico en móvil)
 * dibujado como casillas; los dígitos nunca se muestran, solo puntos.
 */
export const PinInput = forwardRef(function PinInput({ label, hint, error, length = 6, value = '', onChange, autoFocus, disabled, className, onComplete, ...props }, ref) {
  const [focused, setFocused] = useState(false)
  const handle = (e) => {
    const next = e.target.value.replace(/\D/g, '').slice(0, length)
    onChange?.(next)
    if (next.length === length) onComplete?.(next)
  }
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {({ id, describedBy, invalid }) => (
        <div className={cn(styles.pin, invalid && styles['pin--invalid'], disabled && styles['pin--disabled'])}>
          <input
            ref={ref}
            id={id}
            className={styles.pin__input}
            type="password"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d*"
            maxLength={length}
            value={value}
            onChange={handle}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoFocus={autoFocus}
            disabled={disabled}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            {...props}
          />
          <div className={styles.pin__cells} aria-hidden="true">
            {Array.from({ length }, (_, i) => {
              const filled = i < value.length
              const active = focused && (i === value.length || (value.length === length && i === length - 1))
              return (
                <span key={i} className={cn(styles.pin__cell, filled && styles['pin__cell--filled'], active && styles['pin__cell--active'])}>
                  {filled && <motion.span className={styles.pin__dot} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 22 }} />}
                </span>
              )
            })}
          </div>
        </div>
      )}
    </Field>
  )
})
