import { useId } from 'react'
import * as RSwitch from '@radix-ui/react-switch'
import { cn } from '../../../lib/cn'
import styles from './Switch.module.css'

export function Switch({ label, description, className, id: idProp, ...props }) {
  const autoId = useId()
  const id = idProp ?? autoId
  return (
    <div className={cn(styles.switch, props.disabled && styles['switch--disabled'], className)}>
      <RSwitch.Root id={id} className={styles.switch__track} {...props}>
        <RSwitch.Thumb className={styles.switch__thumb} />
      </RSwitch.Root>
      {(label || description) && (
        <label htmlFor={id} className={styles.switch__text}>
          {label && <span className={styles.switch__label}>{label}</span>}
          {description && <span className={styles.switch__desc}>{description}</span>}
        </label>
      )}
    </div>
  )
}
