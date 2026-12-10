import { useId, useState } from 'react'
import * as RTabs from '@radix-ui/react-tabs'
import { motion } from 'motion/react'
import { cn } from '../../../lib/cn'
import styles from './Tabs.module.css'

/**
 * Pestañas con indicador deslizante.
 * @param {{value:string,label:string,icon?:any,content:any}[]} items
 */
export function Tabs({ items = [], value, defaultValue, onValueChange, className, 'aria-label': ariaLabel }) {
  const layoutId = useId()
  const [inner, setInner] = useState(defaultValue ?? items[0]?.value)
  const active = value ?? inner

  const change = (next) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }

  return (
    <RTabs.Root value={active} onValueChange={change} className={cn(styles.tabs, className)}>
      <RTabs.List className={styles.tabs__list} aria-label={ariaLabel}>
        {items.map((it) => (
          <RTabs.Trigger key={it.value} value={it.value} className={styles.tabs__trigger}>
            {active === it.value && (
              <motion.span layoutId={`tab-${layoutId}`} className={styles.tabs__indicator} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
            )}
            <span className={styles.tabs__label}>
              {it.icon}
              {it.label}
            </span>
          </RTabs.Trigger>
        ))}
      </RTabs.List>
      {items.map((it) => (
        <RTabs.Content key={it.value} value={it.value} className={styles.tabs__content}>
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
            {it.content}
          </motion.div>
        </RTabs.Content>
      ))}
    </RTabs.Root>
  )
}
