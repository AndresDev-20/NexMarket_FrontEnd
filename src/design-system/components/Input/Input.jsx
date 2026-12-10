import { forwardRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '../../../lib/cn'
import { Field } from '../Field/Field'
import styles from './Input.module.css'

/** Caja de texto con etiqueta, ayuda, error, ícono y mostrar/ocultar contraseña. */
export const Input = forwardRef(function Input(
  { label, hint, error, required, iconLeft, trailing, type = 'text', className, inputClassName, size = 'md', action, ...props },
  ref,
) {
  const [reveal, setReveal] = useState(false)
  const isPassword = type === 'password'

  return (
    <Field label={label} hint={hint} error={error} required={required} className={className} action={action}>
      {({ id, describedBy, invalid }) => (
        <div className={cn(styles.input, styles[`input--${size}`], invalid && styles['input--invalid'], props.disabled && styles['input--disabled'])}>
          {iconLeft && <span className={styles.input__icon}>{iconLeft}</span>}
          <input
            ref={ref}
            id={id}
            type={isPassword && reveal ? 'text' : type}
            className={cn(styles.input__control, inputClassName)}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            required={required}
            {...props}
          />
          {trailing}
          {isPassword && (
            <button
              type="button"
              className={styles.input__reveal}
              onClick={() => setReveal((v) => !v)}
              aria-label={reveal ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              aria-pressed={reveal}
              tabIndex={-1}
            >
              {reveal ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          )}
        </div>
      )}
    </Field>
  )
})
