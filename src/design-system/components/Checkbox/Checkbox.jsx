import { useId, useState } from 'react'
import * as RCheckbox from '@radix-ui/react-checkbox'
import { motion } from 'motion/react'
import { cn } from '../../../lib/cn'
import styles from './Checkbox.module.css'

/** Casilla con el check "dibujándose" al marcar. Controlada (checked) o no controlada (defaultChecked). */
export function Checkbox({ label, description, checked, defaultChecked = false, onCheckedChange, disabled, className, id: idProp, ...props }) {
  const autoId = useId()
  const id = idProp ?? autoId
  const [inner, setInner] = useState(defaultChecked)
  const isControlled = checked !== undefined
  const value = isControlled ? checked : inner

  const handleChange = (next) => {
    if (!isControlled) setInner(next)
    onCheckedChange?.(next)
  }

  return (
    <div className={cn(styles.checkbox, disabled && styles['checkbox--disabled'], className)}>
      <RCheckbox.Root id={id} className={styles.checkbox__box} checked={value} onCheckedChange={handleChange} disabled={disabled} {...props}>
        <svg viewBox="0 0 16 16" className={styles.checkbox__svg} aria-hidden="true">
          {value === 'indeterminate' ? (
            <motion.path d="M4 8h8" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.18 }} />
          ) : (
            <motion.path
              d="M3.5 8.5l3 3 6-7"
              initial={false}
              animate={{ pathLength: value ? 1 : 0, opacity: value ? 1 : 0 }}
              transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
            />
          )}
        </svg>
      </RCheckbox.Root>
      {(label || description) && (
        <label htmlFor={id} className={styles.checkbox__text}>
          {label && <span className={styles.checkbox__label}>{label}</span>}
          {description && <span className={styles.checkbox__desc}>{description}</span>}
        </label>
      )}
    </div>
  )
}
