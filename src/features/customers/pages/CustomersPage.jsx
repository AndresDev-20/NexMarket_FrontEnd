import { useDeferredValue, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight, LayoutGrid, List, Mail, MapPin, MessageCircle, Phone, Plus, Search, ShieldCheck, Users, Wallet, X } from 'lucide-react'
import { Badge, Button, DataTable, EmptyState, ErrorState, Skeleton, Tooltip } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatMoney, formatNumber } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { prefs } from '../../../lib/session'
import { useElementWidth } from '../../../lib/useElementWidth'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { avatarStyle } from '../../access/visuals'
import { useCustomers } from '../api/customers.api'
import { CustomerStudio } from '../components/CustomerStudio'
import { docText, whatsappUrl } from '../labels'
import cat from '../../catalog/pages/catalog.module.css'
import styles from '../../suppliers/pages/suppliers.module.css'

const PAGE_SIZE = 24
function Segmented({ options, value, onChange, layoutId, label }) {
  return (
    <div className={cat.segmented} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={cn(cat.segmented__item, o.icon && cat['segmented__item--icon'], value === o.value && cat['segmented__item--active'])} onClick={() => onChange(o.value)} aria-label={o.icon ? o.label : undefined}>
          {value === o.value && <motion.span layoutId={layoutId} className={cat.segmented__bg} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          {o.icon ? <o.icon size={15} /> : <span>{o.label}</span>}
        </button>
      ))}
    </div>
  )
}

const initialsOf = (name) => (name || '?').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

/** Llamar, WhatsApp, correo (no abren la ficha). */
function QuickActions({ phone, email }) {
  const wa = whatsappUrl(phone)
  const stop = (e) => e.stopPropagation()
  return (
    <span className={styles.quick} onClick={stop} onKeyDown={stop} role="presentation">
      {phone && (
        <Tooltip content={`Llamar ${phone}`}>
          <a className={styles.quick__btn} href={`tel:${phone.replace(/\s/g, '')}`} aria-label={`Llamar a ${phone}`}>
            <Phone size={15} />
          </a>
        </Tooltip>
      )}
      {wa && (
        <Tooltip content="Escribir por WhatsApp">
          <a className={cn(styles.quick__btn, styles['quick__btn--wa'])} href={wa} target="_blank" rel="noreferrer" aria-label="Escribir por WhatsApp">
            <MessageCircle size={15} />
          </a>
        </Tooltip>
      )}
      {email && (
        <Tooltip content={email}>
          <a className={styles.quick__btn} href={`mailto:${email}`} aria-label={`Enviar correo a ${email}`}>
            <Mail size={15} />
          </a>
        </Tooltip>
      )}
    </span>
  )
}

function CustomerCard({ c, onOpen, index }) {
  const off = c.status !== 'active'
  const credit = Number(c.creditLimit) > 0
  return (
    <motion.div
      layout
      role="button"
      tabIndex={0}
      className={cn(styles.card, off && styles['card--off'])}
      onClick={() => onOpen(c.uuid)}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(c.uuid)}
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.32, ease: EASE, delay: Math.min(index, 11) * 0.03 } }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
      whileHover={{ y: -4 }}
      aria-label={c.displayName}
    >
      <span className={styles.card__band} aria-hidden="true" />
      <header className={styles.card__head}>
        <span className={styles.card__mono} style={off ? undefined : avatarStyle(c.displayName)}>
          {c.isDefault ? <ShieldCheck size={20} /> : initialsOf(c.displayName)}
        </span>
        <span className={styles.card__who}>
          <strong>{c.displayName}</strong>
          <small className="nx-num">{docText(c)}</small>
        </span>
      </header>
      <div className={styles.card__tags}>
        {c.isDefault && (
          <Badge size="sm" tone="info">
            Cliente genérico
          </Badge>
        )}
        <Badge size="sm" tone={credit ? 'warning' : 'neutral'}>
          {credit ? `Crédito ${formatMoney(c.creditLimit)}` : 'Contado'}
        </Badge>
        {c.personType === 'legal' && (
          <Badge size="sm" tone="neutral">
            Empresa
          </Badge>
        )}
        {off && <Badge size="sm">Inactivo</Badge>}
      </div>
      <div className={styles.card__info}>
        {c.mobile && (
          <span>
            <Phone size={13} /> {c.mobile}
          </span>
        )}
        {c.cityName && (
          <span>
            <MapPin size={13} /> {c.cityName}
          </span>
        )}
        {credit && (
          <span>
            <Wallet size={13} /> {c.creditDays} días de plazo
          </span>
        )}
        {c.isDefault && <span>Para ventas sin datos del cliente</span>}
      </div>
      <footer className={styles.card__foot}>
        <QuickActions phone={c.mobile || c.phone} email={c.email} />
      </footer>
    </motion.div>
  )
}

export function CustomersPage() {
  const { can } = useAuth()
  const canManage = can({ permission: 'customers.manage' })
  const [q, setQ] = useState('')
  const search = useDeferredValue(q.trim())
  const [status, setStatus] = useState('active')
  const [credit, setCredit] = useState('all')
  const [page, setPage] = useState(1)
  const [view, setView] = useState(() => prefs.get('customers.view', 'cards'))
  const [studio, setStudio] = useState({ open: false, uuid: null, n: 0 })
  const [boxRef, width] = useElementWidth()

  const query = useCustomers({ page, pageSize: PAGE_SIZE, status, ...(credit !== 'all' && { credit }), ...(search && { q: search }) })
  const list = query.data?.data
  const total = query.data?.meta.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const narrow = width !== null && width < 720
  const open = (uuid) => setStudio((d) => ({ open: true, uuid, n: d.n + 1 }))
  const reset = (fn) => (v) => {
    fn(v)
    setPage(1)
  }

  const columns = useMemo(
    () => [
      {
        id: 'name',
        accessorFn: (c) => c.displayName,
        header: 'Cliente',
        cell: ({ row }) => (
          <span className={styles.rowWho}>
            <span className={styles.rowMono} style={avatarStyle(row.original.displayName)}>
              {initialsOf(row.original.displayName)}
            </span>
            <span>
              <strong>{row.original.displayName}</strong>
              <small className="nx-num">{docText(row.original)}</small>
            </span>
          </span>
        ),
      },
      { id: 'mobile', accessorFn: (c) => c.mobile ?? '', header: 'Celular', cell: ({ row }) => row.original.mobile ?? <span className={styles.muted}>—</span> },
      {
        id: 'credit',
        accessorFn: (c) => Number(c.creditLimit),
        header: 'Crédito',
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => (Number(row.original.creditLimit) > 0 ? `${formatMoney(row.original.creditLimit)} · ${row.original.creditDays} d` : <span className={styles.muted}>Contado</span>),
      },
      { id: 'city', accessorFn: (c) => c.cityName ?? '', header: 'Ciudad', cell: ({ row }) => row.original.cityName ?? <span className={styles.muted}>—</span> },
      { id: 'actions', header: '', enableSorting: false, meta: { align: 'right' }, cell: ({ row }) => <QuickActions phone={row.original.mobile || row.original.phone} email={row.original.email} /> },
    ],
    [],
  )

  return (
    <SettingsSection
      title="Clientes"
      description={total ? `${formatNumber(total)} ${total === 1 ? 'cliente' : 'clientes'}.` : 'Quiénes te compran.'}
      action={
        canManage && (
          <Button iconLeft={<Plus />} onClick={() => open(null)}>
            Nuevo cliente
          </Button>
        )
      }
    >
      <div ref={boxRef} className={cat.panel}>
        <div className={cat.toolbar}>
          <label className={cat.search}>
            <Search size={17} />
            <input type="search" value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Buscar por nombre, documento o celular…" aria-label="Buscar clientes" />
            {q && (
              <button type="button" className={cat.search__clear} onClick={() => reset(setQ)('')} aria-label="Limpiar búsqueda">
                <X size={14} />
              </button>
            )}
          </label>
          <div className={cat.toolbar__right}>
            <Segmented
              label="Crédito"
              layoutId="cus-credit"
              value={credit}
              onChange={reset(setCredit)}
              options={[
                { value: 'all', label: 'Todos' },
                { value: 'yes', label: 'Con crédito' },
                { value: 'no', label: 'Contado' },
              ]}
            />
            <Segmented
              label="Estado"
              layoutId="cus-status"
              value={status}
              onChange={reset(setStatus)}
              options={[
                { value: 'active', label: 'Activos' },
                { value: 'inactive', label: 'Inactivos' },
              ]}
            />
            {!narrow && (
              <Segmented
                label="Vista"
                layoutId="cus-view"
                value={view}
                onChange={(v) => {
                  setView(v)
                  prefs.set('customers.view', v)
                }}
                options={[
                  { value: 'cards', label: 'Vista de tarjetas', icon: LayoutGrid },
                  { value: 'table', label: 'Vista de tabla', icon: List },
                ]}
              />
            )}
          </div>
        </div>

        {query.isError ? (
          <ErrorState message={toApiError(query.error).message} onRetry={() => query.refetch()} />
        ) : !list ? (
          <div className={styles.grid} aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} height={200} radius={18} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title={search ? 'Ningún cliente coincide' : status === 'inactive' ? 'No hay clientes inactivos' : 'Aún no hay clientes'}
            description={search ? 'Prueba con otra palabra, el número de documento o el celular.' : 'Registra a quienes te compran seguido: con su celular puedes escribirles por WhatsApp desde aquí.'}
            action={
              canManage &&
              !search && (
                <Button iconLeft={<Plus />} onClick={() => open(null)}>
                  Nuevo cliente
                </Button>
              )
            }
          />
        ) : narrow || view === 'cards' ? (
          <motion.div className={cn(styles.grid, query.isPlaceholderData && cat['grid--loading'])} role="list" aria-label="Clientes" layout>
            <AnimatePresence mode="popLayout">
              {list.map((c, i) => (
                <div key={c.uuid} role="listitem" className={styles.grid__item}>
                  <CustomerCard c={c} onOpen={open} index={i} />
                </div>
              ))}
            </AnimatePresence>
          </motion.div>
        ) : (
          <DataTable columns={columns} data={list} getRowId={(c) => c.uuid} searchable={false} pageSize={PAGE_SIZE} aria-label="Clientes" onRowClick={(c) => open(c.uuid)} />
        )}

        {pages > 1 && (
          <nav className={cat.pager} aria-label="Paginación">
            <span className="nx-num">
              {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} de {formatNumber(total)}
            </span>
            <div>
              <Button variant="secondary" size="sm" iconLeft={<ChevronLeft />} disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                Anterior
              </Button>
              <Button variant="secondary" size="sm" iconRight={<ChevronRight />} disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                Siguiente
              </Button>
            </div>
          </nav>
        )}
      </div>
      <CustomerStudio key={studio.n} open={studio.open} uuid={studio.uuid} onOpenChange={(o) => setStudio((d) => ({ ...d, open: o }))} onCreated={(c) => setStudio((d) => ({ open: true, uuid: c.uuid, n: d.n + 1 }))} />
    </SettingsSection>
  )
}
