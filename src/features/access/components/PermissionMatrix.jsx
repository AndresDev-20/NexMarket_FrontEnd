import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, Search, ShieldQuestion } from 'lucide-react'
import { Badge, Button, EmptyState, Switch, Tooltip } from '../../../design-system'
import { DURATION, EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { MODULE_ICONS } from '../visuals'
import styles from './PermissionMatrix.module.css'

// Fases ya construidas: sus permisos se usan hoy. Los demás quedan listos para cuando llegue el módulo.
const BUILT = new Set(['F1', 'F2', 'F3', 'F4'])
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function ModuleCard({ group, selected, onToggle, readOnly, grantable, open, onOpenChange, index }) {
  const codes = group.permissions.map((p) => p.code)
  const count = codes.filter((c) => selected.has(c)).length
  const editable = codes.filter((c) => grantable(c))
  const all = count === codes.length
  const Icon = MODULE_ICONS[group.module] ?? ShieldQuestion
  const panelId = `perm-${group.module}`

  return (
    <motion.section
      layout="position"
      className={cn(styles.module, count > 0 && styles['module--on'], all && styles['module--full'])}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE, delay: Math.min(index, 12) * 0.025 } }}
      aria-label={group.label}
    >
      <div className={styles.module__head}>
        <button type="button" className={styles.module__toggle} aria-expanded={open} aria-controls={panelId} onClick={() => onOpenChange(!open)}>
          <span className={styles.module__icon}>
            <Icon size={17} />
          </span>
          <span className={styles.module__title}>
            <span className={styles.module__label}>{group.label}</span>
            <span className={styles.module__bar} aria-hidden="true">
              <motion.span className={styles.module__fill} initial={false} animate={{ width: `${(count / codes.length) * 100}%` }} transition={{ duration: DURATION.slow, ease: EASE }} />
            </span>
          </span>
          <span className={cn(styles.module__count, 'nx-num')}>
            {count}/{codes.length}
          </span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: DURATION.base, ease: EASE }} className={styles.module__chevron}>
            <ChevronDown size={16} />
          </motion.span>
        </button>
        <Switch
          aria-label={`Todos los permisos de ${group.label}`}
          checked={all}
          disabled={readOnly || editable.length === 0}
          onCheckedChange={(v) => onToggle(editable, v)}
        />
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            className={styles.module__body}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1, transition: { duration: DURATION.base, ease: EASE } }}
            exit={{ height: 0, opacity: 0, transition: { duration: DURATION.fast } }}
          >
            <ul className={styles.module__list}>
              {group.permissions.map((p) => {
                const canGrant = grantable(p.code)
                const on = selected.has(p.code)
                const row = (
                  <div className={cn(styles.perm, on && styles['perm--on'], !readOnly && !canGrant && styles['perm--locked'])}>
                    <span className={styles.perm__text}>
                      <span className={styles.perm__label}>{p.description}</span>
                      <span className={styles.perm__meta}>
                        <code>{p.code}</code>
                        {!BUILT.has(p.phase) && (
                          <Badge size="sm" tone="neutral">
                            Desde {p.phase}
                          </Badge>
                        )}
                      </span>
                    </span>
                    <Switch aria-label={p.description} checked={on} disabled={readOnly || !canGrant} onCheckedChange={(v) => onToggle([p.code], v)} />
                  </div>
                )
                return (
                  <li key={p.code}>
                    {!readOnly && !canGrant ? <Tooltip content="No tienes este permiso, por eso no puedes otorgarlo">{row}</Tooltip> : row}
                  </li>
                )
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  )
}

/**
 * Matriz de permisos agrupada por módulo, con buscador y expandir/contraer.
 * @param {object} p catalog (GET /permissions), value (Set), onChange(Set), readOnly, grantable(code)
 */
export function PermissionMatrix({ catalog, value, onChange, readOnly = false, grantable = () => true }) {
  const [query, setQuery] = useState('')
  const [openSet, setOpenSet] = useState(() => new Set(catalog.slice(0, 2).map((g) => g.module)))
  const q = norm(query.trim())

  const groups = useMemo(() => {
    if (!q) return catalog
    return catalog
      .map((g) => (norm(g.label).includes(q) ? g : { ...g, permissions: g.permissions.filter((p) => norm(`${p.description} ${p.code}`).includes(q)) }))
      .filter((g) => g.permissions.length)
  }, [catalog, q])

  const toggle = (codes, on) => {
    const next = new Set(value)
    codes.forEach((c) => (on ? next.add(c) : next.delete(c)))
    onChange(next)
  }
  const allOpen = groups.every((g) => openSet.has(g.module))
  const setOpen = (module, o) =>
    setOpenSet((s) => {
      const n = new Set(s)
      if (o) n.add(module)
      else n.delete(module)
      return n
    })

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search size={16} />
          <input type="search" placeholder="Buscar permiso: anular, precios, caja…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar permiso" />
        </label>
        <Button variant="ghost" size="sm" iconLeft={allOpen ? <ChevronsDownUp /> : <ChevronsUpDown />} onClick={() => setOpenSet(allOpen ? new Set() : new Set(groups.map((g) => g.module)))}>
          {allOpen ? 'Contraer todo' : 'Expandir todo'}
        </Button>
      </div>
      {groups.length === 0 ? (
        <EmptyState compact icon={<Search />} title="Ningún permiso coincide" description="Prueba con otra palabra, por ejemplo «ventas» o «inventario»." />
      ) : (
        <div className={styles.matrix}>
          {groups.map((g, i) => (
            <ModuleCard
              key={g.module}
              index={i}
              group={g}
              selected={value}
              onToggle={toggle}
              readOnly={readOnly}
              grantable={grantable}
              open={Boolean(q) || openSet.has(g.module)}
              onOpenChange={(o) => setOpen(g.module, o)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
