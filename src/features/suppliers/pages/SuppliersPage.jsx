import { useDeferredValue, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight, HandCoins, LayoutGrid, List, Mail, MapPin, MessageCircle, Package, Phone, Plus, Search, UserRound, X } from 'lucide-react'
import { Badge, Button, DataTable, EmptyState, ErrorState, Skeleton, Tooltip } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatNumber } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { prefs } from '../../../lib/session'
import { useElementWidth } from '../../../lib/useElementWidth'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { avatarStyle } from '../../access/visuals'
import { useSuppliers } from '../api/suppliers.api'
import { SupplierStudio } from '../components/SupplierStudio'
import { termsLabel, whatsappUrl } from '../labels'
import cat from '../../catalog/pages/catalog.module.css'
import styles from './suppliers.module.css'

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

/** Botones de contacto rápido (no abren la ficha: detienen el clic de la tarjeta). */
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

function SupplierCard({ s, onOpen, index }) {
  const contact = s.primaryContact
  const phone = contact?.phone || s.mobile || s.phone
  const email = contact?.email || s.email
  const off = s.status !== 'active'
  return (
    <motion.div
      layout
      role="button"
      tabIndex={0}
      className={cn(styles.card, off && styles['card--off'])}
      onClick={() => onOpen(s.uuid)}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(s.uuid)}
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.32, ease: EASE, delay: Math.min(index, 11) * 0.03 } }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
      whileHover={{ y: -4 }}
      aria-label={s.displayName}
    >
      <span className={styles.card__band} aria-hidden="true" />
      <header className={styles.card__head}>
        <span className={styles.card__mono} style={off ? undefined : avatarStyle(s.displayName)}>
          {s.displayName.slice(0, 2).toUpperCase()}
        </span>
        <span className={styles.card__who}>
          <strong>{s.displayName}</strong>
          <small className="nx-num">{s.idType === 'NONE' ? 'Sin documento' : `${s.idType} ${s.idFormatted}`}</small>
        </span>
      </header>
      <div className={styles.card__tags}>
        <Badge size="sm" tone={s.paymentTerms === 'credit' ? 'warning' : 'success'}>
          {termsLabel(s)}
        </Badge>
        {s.idType === 'NONE' && (
          <Badge size="sm" tone="neutral">
            Informal
          </Badge>
        )}
        {off && <Badge size="sm">Inactivo</Badge>}
      </div>
      <div className={styles.card__info}>
        {s.cityName && (
          <span>
            <MapPin size={13} /> {s.cityName}
          </span>
        )}
        <span>
          <UserRound size={13} /> {contact ? `${contact.name}${contact.role ? ` · ${contact.role}` : ''}` : 'Sin contacto'}
        </span>
        <span>
          <Package size={13} /> {s.productCount} {s.productCount === 1 ? 'producto' : 'productos'}
        </span>
      </div>
      <footer className={styles.card__foot}>
        <QuickActions phone={phone} email={email} />
      </footer>
    </motion.div>
  )
}

export function SuppliersPage() {
  const { can } = useAuth()
  const canManage = can({ permission: 'suppliers.manage' })
  const [q, setQ] = useState('')
  const search = useDeferredValue(q.trim())
  const [status, setStatus] = useState('active')
  const [terms, setTerms] = useState('all')
  const [page, setPage] = useState(1)
  const [view, setView] = useState(() => prefs.get('suppliers.view', 'cards'))
  const [drawer, setDrawer] = useState({ open: false, uuid: null, n: 0 })
  const [boxRef, width] = useElementWidth()

  const params = { page, pageSize: PAGE_SIZE, status, ...(terms !== 'all' && { paymentTerms: terms }), ...(search && { q: search }) }
  const query = useSuppliers(params)
  const list = query.data?.data
  const total = query.data?.meta.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const narrow = width !== null && width < 720
  const open = (uuid) => setDrawer((d) => ({ open: true, uuid, n: d.n + 1 }))
  const reset = (fn) => (v) => {
    fn(v)
    setPage(1)
  }

  const columns = useMemo(
    () => [
      {
        id: 'name',
        accessorFn: (s) => s.displayName,
        header: 'Proveedor',
        cell: ({ row }) => (
          <span className={styles.rowWho}>
            <span className={styles.rowMono} style={avatarStyle(row.original.displayName)}>
              {row.original.displayName.slice(0, 2).toUpperCase()}
            </span>
            <span>
              <strong>{row.original.displayName}</strong>
              <small className="nx-num">{row.original.idType === 'NONE' ? 'Sin documento' : row.original.idFormatted}</small>
            </span>
          </span>
        ),
      },
      { id: 'terms', accessorFn: (s) => termsLabel(s), header: 'Pago', cell: ({ row }) => <Badge size="sm" tone={row.original.paymentTerms === 'credit' ? 'warning' : 'success'}>{termsLabel(row.original)}</Badge> },
      { id: 'contact', accessorFn: (s) => s.primaryContact?.name ?? '', header: 'Contacto', cell: ({ row }) => row.original.primaryContact?.name ?? <span className={styles.muted}>—</span> },
      { id: 'products', accessorFn: (s) => s.productCount, header: 'Productos', meta: { align: 'right', numeric: true } },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        meta: { align: 'right' },
        cell: ({ row }) => <QuickActions phone={row.original.primaryContact?.phone || row.original.mobile || row.original.phone} email={row.original.primaryContact?.email || row.original.email} />,
      },
    ],
    [],
  )

  return (
    <SettingsSection
      title="Proveedores"
      description={total ? `${formatNumber(total)} ${total === 1 ? 'proveedor' : 'proveedores'}.` : 'A quién le compras.'}
      action={
        canManage && (
          <Button iconLeft={<Plus />} onClick={() => open(null)}>
            Nuevo proveedor
          </Button>
        )
      }
    >
      <div ref={boxRef} className={cat.panel}>
        <div className={cat.toolbar}>
          <label className={cat.search}>
            <Search size={17} />
            <input type="search" value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Buscar por nombre o NIT…" aria-label="Buscar proveedores" />
            {q && (
              <button type="button" className={cat.search__clear} onClick={() => reset(setQ)('')} aria-label="Limpiar búsqueda">
                <X size={14} />
              </button>
            )}
          </label>
          <div className={cat.toolbar__right}>
            <Segmented
              label="Condición de pago"
              layoutId="sup-terms"
              value={terms}
              onChange={reset(setTerms)}
              options={[
                { value: 'all', label: 'Todos' },
                { value: 'cash', label: 'Contado' },
                { value: 'credit', label: 'Crédito' },
              ]}
            />
            <Segmented
              label="Estado"
              layoutId="sup-status"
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
                layoutId="sup-view"
                value={view}
                onChange={(v) => {
                  setView(v)
                  prefs.set('suppliers.view', v)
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
              <Skeleton key={i} height={220} radius={18} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <EmptyState
            icon={<HandCoins />}
            title={search ? 'Ningún proveedor coincide' : 'Aún no hay proveedores'}
            description={search ? 'Prueba con otra palabra o con el número del NIT.' : 'Crea los proveedores a quienes les compras: con el NIT, el dígito de verificación se calcula solo.'}
            action={
              canManage &&
              !search && (
                <Button iconLeft={<Plus />} onClick={() => open(null)}>
                  Nuevo proveedor
                </Button>
              )
            }
          />
        ) : narrow || view === 'cards' ? (
          <motion.div className={cn(styles.grid, query.isPlaceholderData && cat['grid--loading'])} role="list" aria-label="Proveedores" layout>
            <AnimatePresence mode="popLayout">
              {list.map((s, i) => (
                <div key={s.uuid} role="listitem" className={styles.grid__item}>
                  <SupplierCard s={s} onOpen={open} index={i} />
                </div>
              ))}
            </AnimatePresence>
          </motion.div>
        ) : (
          <DataTable columns={columns} data={list} getRowId={(s) => s.uuid} searchable={false} pageSize={PAGE_SIZE} aria-label="Proveedores" onRowClick={(s) => open(s.uuid)} />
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
      <SupplierStudio key={drawer.n} open={drawer.open} uuid={drawer.uuid} onOpenChange={(o) => setDrawer((d) => ({ ...d, open: o }))} />
    </SettingsSection>
  )
}
