import { useId, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronRight, ChevronsDownUp, ChevronsUpDown, FolderPlus, FolderTree, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Badge, Button, Combobox, ConfirmDialog, EmptyState, Input, Modal, Switch, Tooltip } from '../../../design-system'
import { DURATION, EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { applyServerErrors } from '../../../lib/mutations'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { LoadState } from '../../settings/components/LoadState'
import { useCategories, useSaveCategory } from '../api/catalog.api'
import { CATEGORY_COLORS, CATEGORY_ICONS } from '../visuals'
import { CategoryGlyph } from '../components/CategoryGlyph'
import styles from './catalog.module.css'

const ROOT = 'root'
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Árbol a partir de la lista plana (parentId). */
function buildTree(list) {
  const byParent = new Map()
  for (const c of list) {
    const k = c.parentId ?? ROOT
    if (!byParent.has(k)) byParent.set(k, [])
    byParent.get(k).push(c)
  }
  for (const arr of byParent.values()) arr.sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, 'es'))
  return byParent
}

const schema = z.object({
  name: z.string().trim().min(1, 'Escribe el nombre.').max(80, 'Máximo 80 caracteres.'),
  description: z.string().max(255).optional(),
  parentId: z.string(),
  color: z.string(),
  icon: z.string(),
  isActive: z.boolean(),
})

/** Crear/editar categoría. También se abre desde la ficha del producto («Crear» junto a Categoría). */
export function CategoryModal({ state, onClose, categories, onCreated }) {
  const formId = useId()
  const { create, update } = useSaveCategory()
  const editing = state?.category
  const open = Boolean(state)
  // Descendientes de la que se edita: no pueden ser su nueva categoría padre (evita ciclos)
  const blocked = useMemo(() => {
    if (!editing) return new Set()
    const ids = new Set([editing.uuid])
    let grew = true
    while (grew) {
      grew = false
      for (const c of categories) if (c.parentId && ids.has(c.parentId) && !ids.has(c.uuid)) ids.add(c.uuid) && (grew = true)
    }
    return ids
  }, [editing, categories])

  const { register, control, handleSubmit, setError, reset, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    values: open
      ? {
          name: editing?.name ?? '',
          description: editing?.description ?? '',
          parentId: editing ? editing.parentId ?? ROOT : state.parentId ?? ROOT,
          // Una subcategoría nueva hereda el color de su categoría padre
          color: editing?.color ?? categories.find((c) => c.uuid === state.parentId)?.color ?? CATEGORY_COLORS[0],
          icon: editing?.icon ?? 'Package',
          isActive: editing?.isActive ?? true,
        }
      : undefined,
  })
  const parentOptions = [{ value: ROOT, label: 'Ninguna (categoría principal)' }, ...categories.filter((c) => !blocked.has(c.uuid) && c.isActive).map((c) => ({ value: c.uuid, label: c.fullName }))]
  const pending = create.isPending || update.isPending

  // Al cerrar se limpia el formulario: la próxima vez abre vacío
  const close = () => {
    reset()
    onClose()
  }

  const onSubmit = async (v) => {
    const body = { name: v.name, description: v.description || null, parentId: v.parentId === ROOT ? null : v.parentId, color: v.color, icon: v.icon }
    try {
      if (editing) await update.mutateAsync({ uuid: editing.uuid, version: editing.version, ...body, isActive: v.isActive })
      else {
        // Primero se guarda; después se avisa a quien abrió la ventana (desde el producto)
        const created = await create.mutateAsync(body)
        onCreated?.(created)
      }
      close()
    } catch (err) {
      applyServerErrors(err, setError)
    }
  }

  const parentName = state?.parentId ? categories.find((c) => c.uuid === state.parentId)?.fullName : null
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && close()}
      size="lg"
      title={editing ? `Editar «${editing.name}»` : parentName ? 'Nueva subcategoría' : 'Nueva categoría'}
      description={editing ? 'Si cambias la categoría padre, sus subcategorías se mueven con ella.' : parentName ? `Dentro de ${parentName}.` : 'Las categorías agrupan tus productos; dentro de cada una puedes crear subcategorías.'}
      icon={<FolderTree size={20} />}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={pending} iconLeft={editing ? <Check /> : <Plus />}>
            {editing ? 'Guardar' : 'Crear'}
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className={styles.grid2}>
          <Input label="Nombre" required autoFocus placeholder={state?.parentId ? 'Cuadernos' : 'Útiles escolares'} error={errors.name?.message} {...register('name')} />
          <Controller name="parentId" control={control} render={({ field }) => <Combobox label="Dentro de" options={parentOptions} value={field.value} onValueChange={field.onChange} searchPlaceholder="Buscar categoría…" />} />
        </div>
        <Input label="Descripción" placeholder="Opcional" {...register('description')} />
        <Controller
          name="color"
          control={control}
          render={({ field }) => (
            <div className={styles.pickBlock}>
              <span className={styles.pickLabel} id="cat-color">
                Color
              </span>
              <div className={styles.swatches} role="radiogroup" aria-labelledby="cat-color">
                {CATEGORY_COLORS.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={field.value === c} aria-label={c} className={styles.swatch} style={{ background: c }} onClick={() => field.onChange(c)}>
                    {field.value === c && (
                      <motion.span layoutId="swatch-on" className={styles.swatch__ring} transition={{ type: 'spring', stiffness: 500, damping: 32 }}>
                        <Check size={14} strokeWidth={3} />
                      </motion.span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        />
        <Controller
          name="icon"
          control={control}
          render={({ field }) => (
            <Controller
              name="color"
              control={control}
              render={({ field: colorField }) => (
                <div className={styles.pickBlock}>
                  <span className={styles.pickLabel} id="cat-icon">
                    Ícono
                  </span>
                  <div className={styles.icons} role="radiogroup" aria-labelledby="cat-icon">
                    {Object.entries(CATEGORY_ICONS).map(([name, Icon]) => {
                      const on = field.value === name
                      return (
                        <motion.button
                          key={name}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          aria-label={name}
                          className={cn(styles.iconOpt, on && styles['iconOpt--on'])}
                          style={on ? { background: colorField.value, borderColor: colorField.value } : undefined}
                          onClick={() => field.onChange(name)}
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.92 }}
                        >
                          <Icon size={17} />
                        </motion.button>
                      )
                    })}
                  </div>
                </div>
              )}
            />
          )}
        />
        {editing && <Controller name="isActive" control={control} render={({ field }) => <Switch label="Categoría activa" description="Solo se puede inactivar si no tiene subcategorías ni productos activos." checked={field.value} onCheckedChange={field.onChange} />} />}
      </form>
    </Modal>
  )
}

function TreeNode({ node, depth, tree, expanded, toggle, onAdd, onEdit, onDelete, canManage, matches }) {
  const children = (tree.get(node.uuid) ?? []).filter((c) => !matches || matches.has(c.uuid))
  const hasChildren = children.length > 0
  const isOpen = expanded.has(node.uuid) || Boolean(matches)
  const color = node.color ?? '#1E6BFF'
  return (
    <li className={styles.tree__item} role="treeitem" aria-expanded={hasChildren ? isOpen : undefined} aria-label={node.name}>
      <motion.div className={cn(styles.node, !node.isActive && styles['node--off'])} style={{ '--depth': depth, '--cat': color }} layout="position" whileHover={{ x: 2 }}>
        <button type="button" className={cn(styles.node__toggle, !hasChildren && styles['node__toggle--leaf'])} onClick={() => hasChildren && toggle(node.uuid)} aria-label={hasChildren ? (isOpen ? `Contraer ${node.name}` : `Expandir ${node.name}`) : undefined} aria-hidden={hasChildren ? undefined : true} tabIndex={hasChildren ? 0 : -1}>
          {hasChildren && (
            <motion.span animate={{ rotate: isOpen ? 90 : 0 }} transition={{ duration: DURATION.base, ease: EASE }}>
              <ChevronRight size={16} />
            </motion.span>
          )}
        </button>
        <span className={styles.node__icon}>
          <CategoryGlyph name={node.icon} size={17} />
        </span>
        <span className={styles.node__text}>
          <strong>{node.name}</strong>
          {node.description && <small>{node.description}</small>}
        </span>
        <span className={styles.node__meta}>
          {!node.isActive && <Badge size="sm">Inactiva</Badge>}
          {node.childCount > 0 && (
            <Tooltip content="Subcategorías">
              <span className={styles.node__count}>
                <FolderTree size={12} /> {node.childCount}
              </span>
            </Tooltip>
          )}
          <Tooltip content="Productos activos">
            <span className={cn(styles.node__count, node.productCount > 0 && styles['node__count--on'])}>{node.productCount}</span>
          </Tooltip>
        </span>
        {canManage && (
          <span className={styles.node__actions}>
            <Tooltip content="Nueva subcategoría">
              <Button variant="ghost" size="sm" iconOnly aria-label={`Nueva subcategoría en ${node.name}`} onClick={() => onAdd(node.uuid)}>
                <FolderPlus />
              </Button>
            </Tooltip>
            <Tooltip content="Editar">
              <Button variant="ghost" size="sm" iconOnly aria-label={`Editar ${node.name}`} onClick={() => onEdit(node)}>
                <Pencil />
              </Button>
            </Tooltip>
            <Tooltip content={node.childCount || node.productCount ? 'Tiene subcategorías o productos: inactívala' : 'Eliminar'}>
              <span>
                <Button variant="ghost" size="sm" iconOnly aria-label={`Eliminar ${node.name}`} disabled={node.childCount > 0 || node.productCount > 0} onClick={() => onDelete(node)}>
                  <Trash2 />
                </Button>
              </span>
            </Tooltip>
          </span>
        )}
      </motion.div>
      <AnimatePresence initial={false}>
        {hasChildren && isOpen && (
          <motion.ul
            role="group"
            className={styles.tree__children}
            style={{ '--depth': depth }}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1, transition: { duration: DURATION.base, ease: EASE } }}
            exit={{ height: 0, opacity: 0, transition: { duration: DURATION.fast } }}
          >
            {children.map((c) => (
              <TreeNode key={c.uuid} node={c} depth={depth + 1} tree={tree} expanded={expanded} toggle={toggle} onAdd={onAdd} onEdit={onEdit} onDelete={onDelete} canManage={canManage} matches={matches} />
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </li>
  )
}

export function CategoriesPage() {
  const query = useCategories()
  const { remove } = useSaveCategory()
  const { can } = useAuth()
  const canManage = can({ permission: 'products.manage' })
  const [expanded, setExpanded] = useState(() => new Set())
  const [modal, setModal] = useState(null) // { parentId? , category? }
  const [deleting, setDeleting] = useState(null)
  const [q, setQ] = useState('')

  const list = useMemo(() => query.data ?? [], [query.data])
  const tree = useMemo(() => buildTree(list), [list])
  const roots = tree.get(ROOT) ?? []
  const withChildren = list.filter((c) => c.childCount > 0).map((c) => c.uuid)
  const allOpen = withChildren.length > 0 && withChildren.every((id) => expanded.has(id))

  // Al buscar se muestran las coincidencias con toda su rama (ancestros incluidos)
  const matches = useMemo(() => {
    const term = norm(q.trim())
    if (!term) return null
    const byId = new Map(list.map((c) => [c.uuid, c]))
    const keep = new Set()
    for (const c of list) {
      if (!norm(c.name).includes(term)) continue
      let cur = c
      while (cur) {
        keep.add(cur.uuid)
        cur = cur.parentId ? byId.get(cur.parentId) : null
      }
    }
    return keep
  }, [q, list])

  const toggle = (id) =>
    setExpanded((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const onAdd = (parentId) => {
    if (parentId) setExpanded((s) => new Set(s).add(parentId))
    setModal({ parentId })
  }

  const visibleRoots = roots.filter((c) => !matches || matches.has(c.uuid))
  const subCount = list.filter((c) => c.parentId).length

  return (
    <SettingsSection
      title="Categorías"
      description={list.length ? `${roots.length} ${roots.length === 1 ? 'categoría principal' : 'categorías principales'} y ${subCount} ${subCount === 1 ? 'subcategoría' : 'subcategorías'}.` : 'Organiza tus productos: por ejemplo Útiles escolares › Cuadernos, o Juguetería › Vehículos.'}
      action={
        canManage && (
          <Button iconLeft={<Plus />} onClick={() => onAdd(null)}>
            Nueva categoría
          </Button>
        )
      }
    >
      <LoadState query={query} />
      {query.data &&
        (list.length === 0 ? (
          <EmptyState
            icon={<FolderTree />}
            title="Aún no hay categorías"
            description="Empieza por las grandes (Útiles escolares, Juguetería, Hogar…) y dentro de cada una crea sus subcategorías."
            action={
              canManage && (
                <Button iconLeft={<Plus />} onClick={() => onAdd(null)}>
                  Crear la primera
                </Button>
              )
            }
          />
        ) : (
          <div className={styles.treePanel}>
            <div className={styles.toolbar}>
              <label className={styles.search}>
                <Search size={17} />
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar categoría o subcategoría…" aria-label="Buscar categorías" />
              </label>
              {!q && withChildren.length > 0 && (
                <Button variant="ghost" size="sm" iconLeft={allOpen ? <ChevronsDownUp /> : <ChevronsUpDown />} onClick={() => setExpanded(allOpen ? new Set() : new Set(withChildren))}>
                  {allOpen ? 'Contraer todo' : 'Expandir todo'}
                </Button>
              )}
            </div>
            {visibleRoots.length === 0 ? (
              <EmptyState compact icon={<Search />} title="Ninguna categoría coincide" description="Prueba con otra palabra." />
            ) : (
              <ul className={styles.tree} role="tree" aria-label="Categorías">
                {visibleRoots.map((c) => (
                  <TreeNode key={c.uuid} node={c} depth={0} tree={tree} expanded={expanded} toggle={toggle} onAdd={onAdd} onEdit={(category) => setModal({ category })} onDelete={setDeleting} canManage={canManage} matches={matches} />
                ))}
              </ul>
            )}
          </div>
        ))}
      <CategoryModal state={modal} onClose={() => setModal(null)} categories={list} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`¿Eliminar «${deleting?.name}»?`}
        description="La categoría está vacía. Esta acción no se puede deshacer y queda en la auditoría."
        confirmLabel="Eliminar"
        loading={remove.isPending}
        onConfirm={async () => {
          await remove.mutateAsync({ uuid: deleting.uuid })
          setDeleting(null)
        }}
      />
    </SettingsSection>
  )
}
