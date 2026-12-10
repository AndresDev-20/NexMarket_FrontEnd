import * as RTooltip from '@radix-ui/react-tooltip'
import styles from './Tooltip.module.css'

export const TooltipProvider = ({ children }) => (
  <RTooltip.Provider delayDuration={250} skipDelayDuration={150}>
    {children}
  </RTooltip.Provider>
)

/** Tooltip accesible. Si `content` es vacío o `disabled`, solo renderiza el hijo. */
export function Tooltip({ content, side = 'top', disabled = false, children }) {
  if (!content || disabled) return children
  return (
    <RTooltip.Root>
      <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content side={side} sideOffset={8} className={styles.tooltip}>
          {content}
          <RTooltip.Arrow className={styles.tooltip__arrow} />
        </RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  )
}
