import * as RSelect from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '../../../lib/cn'
import { Field } from '../Field/Field'
import styles from './Select.module.css'

/**
 * Lista desplegable accesible (Radix).
 * @param {{value:string,label:string,description?:string,disabled?:boolean}[]} options
 */
export function Select({ label, hint, error, required, options = [], value, onValueChange, placeholder = 'Selecciona…', disabled, className, size = 'md', 'aria-label': ariaLabel }) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {({ id, describedBy, invalid }) => (
        <RSelect.Root value={value} onValueChange={onValueChange} disabled={disabled}>
          <RSelect.Trigger
            id={id}
            className={cn(styles.trigger, styles[`trigger--${size}`], invalid && styles['trigger--invalid'])}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            aria-label={ariaLabel}
          >
            <RSelect.Value placeholder={<span className={styles.placeholder}>{placeholder}</span>} />
            <RSelect.Icon className={styles.chevron}>
              <ChevronDown size={16} />
            </RSelect.Icon>
          </RSelect.Trigger>
          <RSelect.Portal>
            <RSelect.Content className={styles.content} position="popper" sideOffset={6}>
              <RSelect.Viewport className={styles.viewport}>
                {options.map((o) => (
                  <RSelect.Item key={o.value} value={o.value} disabled={o.disabled} className={styles.item}>
                    <div className={styles.item__text}>
                      <RSelect.ItemText>{o.label}</RSelect.ItemText>
                      {o.description && <span className={styles.item__desc}>{o.description}</span>}
                    </div>
                    <RSelect.ItemIndicator className={styles.item__check}>
                      <Check size={15} />
                    </RSelect.ItemIndicator>
                  </RSelect.Item>
                ))}
              </RSelect.Viewport>
            </RSelect.Content>
          </RSelect.Portal>
        </RSelect.Root>
      )}
    </Field>
  )
}
