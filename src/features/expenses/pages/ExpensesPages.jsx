import { createContext, useCallback, useContext, useDeferredValue, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import dayjs from 'dayjs'
import { CalendarDays, Paperclip, Plus, Receipt, Search, Tags, TrendingDown, Wallet, X } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { Badge, Button, EmptyState, ErrorState, Select, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatDate, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { canAccess } from '../../../lib/permissions'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { Pager, Segmented } from '../../inventory/components/InvUi'
import { useExpenseCategories, useExpenseSummary, useExpenses } from '../api/expenses.api'
import { CategoryStudio } from '../components/CategoryStudio'
import { ExpenseDialog } from '../components/ExpenseDialog'
import { ExpenseStudio } from '../components/ExpenseStudio'
import { EXPENSE_SECTIONS, GRADIENT, SOURCE, num } from '../labels'
import cat from '../../catalog/pages/catalog.module.css'
import inv from '../../inventory/pages/inventory.module.css'

const compact = (n) => (n >= 1e6 ? `$ ${(n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M` : formatMoney(n))
const rowAnim = (i) => ({ initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }, whileHover: { y: -2 } })
const RANGES = {
  today: () => [dayjs(), dayjs()],
  week: () => [dayjs().subtract(6, 'day'), dayjs()],
  month: () => [dayjs().startOf('month'), dayjs()],
  last: () => [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')],
}
const rangeOf = (k) => RANGES[k]().map((d) => d.format('YYYY-MM-DD'))

const DeskContext = createContext(null)
const useDesk = () => useContext(DeskContext)

/** Ventanas de Gastos: nuevo gasto → su ficha. */
function ExpensesDesk({ children }) {
  const [view, setView] = useState(null)
  const show = useCallback((kind, props = {}) => setView({ kind, props, n: Date.now() }), [])
  const close = useCallback(() => setView(null), [])
  const api = useMemo(() => ({ create: () => show('create'), open: (uuid) => show('expense', { uuid }) }), [show])
  const k = view?.kind
  return (
    <DeskContext.Provider value={api}>
      {children}
      <ExpenseStudio key={`n-${k === 'create' && view.n}`} open={k === 'create'} onOpenChange={(o) => !o && close()} onDone={(e) => api.open(e.uuid)} />
      <ExpenseDialog key={`e-${view?.props.uuid}`} uuid={k === 'expense' ? view.props.uuid : null} onClose={close} />
    </DeskContext.Provider>
  )
}

function NewButton() {
  const { can } = useAuth()
  const desk = useDesk()
  if (!can({ permission: 'expenses.create' })) return null
  return (
    <Button iconLeft={<Plus />} onClick={desk.create}>
      Registrar gasto
    </Button>
  )
}

/** Gastos: portada con lo gastado hoy y en el mes + pestañas. */
export function ExpensesLayout() {
  const { session } = useAuth()
  const d = useExpenseSummary().data
  const top = d?.byCategory[0]
  return (
    <ExpensesDesk>
      <ModuleLayout
        icon={Wallet}
        title="Gastos"
        description="Lo que cuesta operar el negocio: arriendo, servicios, transporte… desde la caja o desde otra cuenta, cada uno con su soporte."
        breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Gastos' }]}
        stats={[
          { key: 'today', label: 'Gastado hoy', value: d ? num(d.today) : undefined, format: compact, icon: TrendingDown, tone: 'amber' },
          { key: 'month', label: `Este mes · ${d?.count ?? '…'} gastos`, value: d ? num(d.month) : undefined, format: compact, icon: CalendarDays, tone: 'violet' },
          { key: 'top', label: top ? `Mayor categoría · ${top.name}` : 'Mayor categoría del mes', value: d ? num(top?.total) : undefined, format: compact, icon: Tags, tone: 'blue' },
        ]}
        sections={EXPENSE_SECTIONS.filter((x) => canAccess(session, x.rule)).map((x) => ({ to: x.path ? `/gastos/${x.path}` : '/gastos', label: x.label, icon: x.icon }))}
        layoutId="expenses-pill"
        navLabel="Secciones de gastos"
        actions={<NewButton />}
      />
    </ExpensesDesk>
  )
}

const PAGE = 25

export function ExpensesPage() {
  const desk = useDesk()
  const categories = useExpenseCategories({ all: true }).data ?? []
  const [range, setRange] = useState('month')
  const [source, setSource] = useState('all')
  const [categoryId, setCategoryId] = useState('all')
  const [q, setQ] = useState('')
  const search = useDeferredValue(q.trim())
  const [page, setPage] = useState(1)
  const [from, to] = rangeOf(range)
  const query = useExpenses({ page, pageSize: PAGE, from, to, ...(source !== 'all' && { source }), ...(categoryId !== 'all' && { categoryId }), ...(search && { q: search }) })
  const rows = query.data?.data
  const reset = (fn) => (v) => {
    fn(v)
    setPage(1)
  }

  return (
    <SettingsSection title="Historial de gastos" description="Toca un gasto para ver su soporte o anularlo. Un gasto no se edita: se anula con motivo." action={<NewButton />}>
      <div className={inv.stack}>
        <div className={cat.toolbar}>
          <label className={cat.search}>
            <Search size={17} />
            <input type="search" value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Número, descripción o a quién se pagó…" aria-label="Buscar gasto" />
            {q && (
              <button type="button" className={cat.search__clear} onClick={() => reset(setQ)('')} aria-label="Limpiar búsqueda">
                <X size={14} />
              </button>
            )}
          </label>
          <div className={cat.toolbar__right}>
            <Segmented
              label="Periodo"
              layoutId="expenses-range"
              value={range}
              onChange={reset(setRange)}
              options={[
                { value: 'today', label: 'Hoy' },
                { value: 'week', label: '7 días' },
                { value: 'month', label: 'Este mes' },
                { value: 'last', label: 'Mes pasado' },
              ]}
            />
          </div>
        </div>
        <div className={cat.toolbar}>
          <Segmented
            label="Origen"
            layoutId="expenses-source"
            value={source}
            onChange={reset(setSource)}
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'cash', label: 'Caja' },
              { value: 'account', label: 'Otra cuenta' },
            ]}
          />
          <div className={cat.toolbar__right} style={{ minWidth: 220 }}>
            <Select aria-label="Categoría" options={[{ value: 'all', label: 'Todas las categorías' }, ...categories.map((c) => ({ value: c.uuid, label: c.name }))]} value={categoryId} onValueChange={reset(setCategoryId)} />
          </div>
        </div>
        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <Skeleton height={220} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<Receipt />} title="No hay gastos con estos filtros" description="Los gastos que registres desde aquí o desde la caja aparecen en esta lista." />
        ) : (
          <div className={inv.docs}>
            {rows.map((x, i) => {
              const voided = x.status === 'voided'
              return (
                <motion.button key={x.uuid} type="button" className={inv.docRow} onClick={() => desk.open(x.uuid)} {...rowAnim(i)}>
                  <span className={inv.docRow__icon} style={{ background: voided ? GRADIENT.voided : x.source === 'cash' ? GRADIENT.cash : GRADIENT.account }}>
                    <Receipt size={20} />
                  </span>
                  <span className={inv.docRow__text}>
                    <strong>
                      {x.number} · {x.description}
                    </strong>
                    <small>
                      {formatDate(x.date)} · {x.category.name}
                      {x.payee && ` · ${x.payee}`}
                      {x.hasAttachment && (
                        <>
                          {' · '}
                          <Paperclip size={12} style={{ verticalAlign: '-2px' }} aria-label="Con soporte" />
                        </>
                      )}
                    </small>
                  </span>
                  <span className={inv.docRow__end}>
                    <strong className="nx-num" style={voided ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>
                      {formatMoney(x.amount)}
                    </strong>
                    <Badge size="sm" tone={voided ? 'danger' : x.source === 'cash' ? 'warning' : 'info'} dot>
                      {voided ? 'Anulado' : x.source === 'cash' ? 'Caja' : x.method ?? SOURCE.account}
                    </Badge>
                  </span>
                </motion.button>
              )
            })}
          </div>
        )}
        <Pager page={page} pageSize={PAGE} total={query.data?.meta.total ?? 0} onPage={setPage} />
      </div>
    </SettingsSection>
  )
}

export function CategoriesPage() {
  const { can } = useAuth()
  const query = useExpenseCategories({ all: true })
  const month = useExpenseSummary().data
  const [edit, setEdit] = useState(null)
  const rows = query.data
  const manage = can({ permission: 'expenses.manage' })
  const spent = (uuid) => month?.byCategory.find((c) => c.uuid === uuid)

  return (
    <SettingsSection
      title="Categorías de gasto"
      description="Cada categoría tiene su propia cuenta de gasto. No se borran: se inactivan para conservar el historial."
      action={
        manage && (
          <Button iconLeft={<Plus />} onClick={() => setEdit({ n: Date.now() })}>
            Nueva categoría
          </Button>
        )
      }
    >
      {query.isError ? (
        <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
      ) : !rows ? (
        <Skeleton height={220} radius={16} />
      ) : (
        <div className={inv.docs}>
          {rows.map((c, i) => {
            const m = spent(c.uuid)
            return (
              <motion.button key={c.uuid} type="button" className={inv.docRow} disabled={!manage} onClick={() => manage && setEdit({ category: c, n: Date.now() })} {...rowAnim(i)} style={c.isActive ? undefined : { opacity: 0.6 }}>
                <span className={inv.docRow__icon} style={{ background: c.isActive ? GRADIENT.category : GRADIENT.voided }}>
                  <Tags size={20} />
                </span>
                <span className={inv.docRow__text}>
                  <strong>{c.name}</strong>
                  <small>
                    {c.account ? `Cuenta ${c.account.code}` : ''}
                    {c.description && ` · ${c.description}`}
                  </small>
                </span>
                <span className={inv.docRow__end}>
                  <strong className="nx-num">{formatMoney(m?.total ?? 0)}</strong>
                  {c.isActive ? (
                    <Badge size="sm" tone="neutral">
                      {m ? `${m.count} este mes` : 'Este mes'}
                    </Badge>
                  ) : (
                    <Badge size="sm" tone="neutral" dot>
                      Inactiva
                    </Badge>
                  )}
                </span>
              </motion.button>
            )
          })}
        </div>
      )}
      {edit && <CategoryStudio key={edit.n} open category={edit.category} onClose={() => setEdit(null)} />}
    </SettingsSection>
  )
}
