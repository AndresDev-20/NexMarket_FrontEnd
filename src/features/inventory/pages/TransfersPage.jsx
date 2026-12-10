import { useState } from 'react'
import { motion } from 'motion/react'
import { ArrowLeftRight, ArrowRight } from 'lucide-react'
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatDateTime, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { useTransfers } from '../api/inventory.api'
import { Pager, Segmented } from '../components/InvUi'
import { TransferDialog } from '../components/TransferDialog'
import { TransferStudio } from '../components/TransferStudio'
import { TRANSFER_STATUS, num, qty } from '../labels'
import cat from '../../catalog/pages/catalog.module.css'
import s from './inventory.module.css'

const PAGE_SIZE = 25

export function TransfersPage() {
  const { can } = useAuth()
  const [direction, setDirection] = useState('all')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(null)
  const [creating, setCreating] = useState(0)
  const query = useTransfers({ page, pageSize: PAGE_SIZE, ...(direction !== 'all' && { direction }), ...(status !== 'all' && { status }) })
  const incoming = useTransfers({ page: 1, pageSize: 1, direction: 'incoming', status: 'in_transit' }).data?.meta.total
  const rows = query.data?.data
  const resetPage = (fn) => (v) => {
    fn(v)
    setPage(1)
  }

  return (
    <SettingsSection
      title="Traslados"
      description="Mercancía que se mueve entre sucursales: sale del origen al costo promedio y entra al destino cuando lo confirman."
      action={
        can({ permission: 'inventory.transfer' }) && (
          <Button iconLeft={<ArrowLeftRight />} onClick={() => setCreating((n) => n + 1)}>
            Nuevo traslado
          </Button>
        )
      }
    >
      <div className={s.stack}>
        <div className={cat.toolbar}>
          <Segmented
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'incoming', label: 'Por recibir', count: incoming },
              { value: 'outgoing', label: 'Enviados' },
            ]}
            value={direction}
            onChange={resetPage((v) => {
              setDirection(v)
              setStatus(v === 'incoming' ? 'in_transit' : 'all')
            })}
            layoutId="tr-direction"
            label="Dirección"
          />
          <div className={cat.toolbar__right}>
            <Segmented
              options={[
                { value: 'all', label: 'Todos los estados' },
                { value: 'draft', label: 'Borradores' },
                { value: 'in_transit', label: 'En tránsito' },
                { value: 'received', label: 'Recibidos' },
              ]}
              value={status}
              onChange={resetPage(setStatus)}
              layoutId="tr-status"
              label="Estado"
            />
          </div>
        </div>
        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <Skeleton height={200} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<ArrowLeftRight />} title={direction === 'incoming' ? 'Nada por recibir' : 'Aún no hay traslados'} description="Mueve mercancía entre sucursales; el destino confirma lo que llegó." />
        ) : (
          <div className={s.docs}>
            {rows.map((t, i) => {
              const st = TRANSFER_STATUS[t.status]
              return (
                <motion.button key={t.uuid} type="button" className={s.docRow} onClick={() => setOpen(t.uuid)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }} whileHover={{ y: -2 }}>
                  <span className={s.docRow__icon} style={{ background: 'linear-gradient(135deg,#d97706,#fbbf24)' }}>
                    <ArrowLeftRight size={20} />
                  </span>
                  <span className={s.docRow__text}>
                    <strong>
                      {t.number}
                      <span className={s.route}>
                        {t.from?.name} <ArrowRight size={13} /> {t.to?.name}
                      </span>
                    </strong>
                    <small>
                      {t.lines.length} {t.lines.length === 1 ? 'producto' : 'productos'} · {qty(t.lines.reduce((a, l) => a + num(l.qtySent), 0))} unidades · {formatDateTime(t.sentAt ?? t.createdAt)}
                    </small>
                  </span>
                  <span className={s.docRow__end}>
                    {num(t.totalCost) > 0 && <strong className="nx-num">{formatMoney(t.totalCost)}</strong>}
                    <Badge size="sm" tone={st.tone} dot>
                      {st.label}
                    </Badge>
                  </span>
                </motion.button>
              )
            })}
          </div>
        )}
        <Pager page={page} pageSize={PAGE_SIZE} total={query.data?.meta.total ?? 0} onPage={setPage} />
      </div>
      <TransferDialog key={open ?? 'none'} uuid={open} onClose={() => setOpen(null)} />
      <TransferStudio key={`new-${creating}`} open={creating > 0 && !open} onOpenChange={(o) => !o && setCreating(0)} />
    </SettingsSection>
  )
}
