import { forwardRef } from 'react'
import { Input } from '../Input/Input'
import { formatMoneyInput, parseMoneyInput } from './moneyFormat'
import styles from './MoneyInput.module.css'

/**
 * Monto en pesos colombianos. `value` y `onValueChange` usan string decimal (nunca Number),
 * listo para enviarlo al API.
 */
export const MoneyInput = forwardRef(function MoneyInput({ value, onValueChange, decimals = 0, ...props }, ref) {
  return (
    <Input
      ref={ref}
      inputMode={decimals ? 'decimal' : 'numeric'}
      autoComplete="off"
      iconLeft={<span className={styles.money__symbol}>$</span>}
      inputClassName={`${styles.money__control} nx-num`}
      value={formatMoneyInput(value, decimals)}
      onChange={(e) => onValueChange?.(parseMoneyInput(e.target.value, decimals))}
      {...props}
    />
  )
})
