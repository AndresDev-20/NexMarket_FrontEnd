import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Command } from 'cmdk'
import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { cn } from '../../../lib/cn'
import { Field } from '../Field/Field'
import styles from './Combobox.module.css'

/**
 * Selector con búsqueda (miles de opciones: productos, clientes, proveedores).
 * @param {{value:string,label:string,description?:string}[]} options
 */
export function Combobox({
  label,
  hint,
  error,
  required,
  options = [],
  value,
  onValueChange,
  placeholder = 'Selecciona…',
  searchPlaceholder = 'Buscar…',
  emptyText = 'Sin resultados',
  className,
  action,
}) {
  const [open, setOpen] = useState(false)
  const selected = options.find((o) => o.value === value)

  return (
    <Field label={label} hint={hint} error={error} required={required} className={className} action={action}>
      {({ id, describedBy, invalid }) => (
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger
            id={id}
            className={cn(styles.trigger, invalid && styles['trigger--invalid'])}
            aria-describedby={describedBy}
            role="combobox"
            aria-expanded={open}
          >
            <span className={cn(!selected && styles.placeholder)}>{selected ? selected.label : placeholder}</span>
            <ChevronsUpDown size={16} className={styles.chevron} />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content className={styles.content} sideOffset={6} align="start">
              <Command className={styles.command} loop>
                <div className={styles.search}>
                  <Search size={15} />
                  <Command.Input className={styles.search__input} placeholder={searchPlaceholder} autoFocus />
                </div>
                <Command.List className={styles.list}>
                  <Command.Empty className={styles.empty}>{emptyText}</Command.Empty>
                  {options.map((o) => (
                    <Command.Item
                      key={o.value}
                      value={`${o.label} ${o.description ?? ''} ${o.value}`}
                      className={styles.item}
                      onSelect={() => {
                        onValueChange?.(o.value)
                        setOpen(false)
                      }}
                    >
                      <div className={styles.item__text}>
                        <span>{o.label}</span>
                        {o.description && <span className={styles.item__desc}>{o.description}</span>}
                      </div>
                      {o.value === value && <Check size={15} className={styles.item__check} />}
                    </Command.Item>
                  ))}
                </Command.List>
              </Command>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </Field>
  )
}
