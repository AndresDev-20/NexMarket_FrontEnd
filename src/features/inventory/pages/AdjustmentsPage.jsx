import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDownLeft, ArrowUpRight, SlidersHorizontal } from 'lucide-react'
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatDateTime, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { useAdjustments } from '../api/inventory.api'
import { AdjustmentDialog } from '../components/AdjustmentDialog'
import { AdjustmentStudio } from '../components/AdjustmentStudio'
import { BranchSelect, Pager, Segmented } from '../components/InvUi'
import { ADJ_STATUS, reasonLabel } from '../labels'
import cat from '../../catalog/pages/catalog.module.css'
import s from './inventory.module.css'

const PAGE_SIZE = 25

export function AdjustmentsPage() {
  const { can } = useAuth()
  const [status, setStatus] = useState('all')
  const [branchId, setBranchId] = useState('all')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(null)
  const [creating, setCreating] = useState(0)
  const params = { page, pageSize: PAGE_SIZE, ...(status !== 'all' && { status }), ...(branchId !== 'all' && { branchId }) }
  const query = useAdjustments(params)
  const pending = useAdjustments({ page: 1, pageSize: 1, status: 'pending' }).data?.meta.total
  const rows = query.data?.data

  return (
    <SettingsSection
      title="Ajustes"
      description="Entradas y salidas por avería, pérdida, sobrante o corrección. Los que superan el monto de la empresa esperan aprobación."
      action={
        can({ permission: 'inventory.adjust' }) && (
          <Button iconLeft={<SlidersHorizontal />} onClick={() => setCreating((n) => n + 1)}>
            Nuevo ajuste
          </Button>
        )
      }
    >
      <div className={s.stack}>
        <div className={cat.toolbar}>
          <Segmented
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'pending', label: 'Pendientes', count: pending },
              { value: 'approved', label: 'Aplicados' },
              { value: 'rejected', label: 'Rechazados' },
            ]}
            value={status}
            onChange={(v) => {
              setStatus(v)
              setPage(1)
            }}
            layoutId="adj-status"
            label="Estado"
          />
          <div className={cat.toolbar__right}>
            <BranchSelect
              value={branchId}
              onChange={(v) => {
                setBranchId(v)
                setPage(1)
              }}
              className={s.branchSelect}
            />
          </div>
        </div>
        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <Skeleton height={240} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<SlidersHorizontal />} title={status === 'pending' ? 'No hay ajustes pendientes' : 'Aún no hay ajustes'} description="Registra aquí averías, pérdidas, vencidos o sobrantes para que las existencias cuadren con la realidad." />
        ) : (
          <div className={s.docs}>
            <AnimatePresence initial={false}>
              {rows.map((a, i) => {
                const outs = a.lines.filter((l) => l.direction === 'out').length
                const st = ADJ_STATUS[a.status]
                return (
                  <motion.button key={a.uuid} type="button" className={s.docRow} onClick={() => setOpen(a.uuid)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }} whileHover={{ y: -2 }}>
                    <span className={s.docRow__icon} style={{ background: outs ? 'linear-gradient(135deg,#dc2626,#f87171)' : 'linear-gradient(135deg,#16a34a,#4ade80)' }}>
                      {outs ? <ArrowUpRight size={20} /> : <ArrowDownLeft size={20} />}
                    </span>
                    <span className={s.docRow__text}>
                      <strong>
                        {a.number} · {reasonLabel(a.reason)}
                      </strong>
                      <small>
                        {a.branch?.name} · {a.lines.length} {a.lines.length === 1 ? 'producto' : 'productos'} · {a.createdBy} · {formatDateTime(a.createdAt)}
                      </small>
                    </span>
                    <span className={s.docRow__end}>
                      <strong className="nx-num">{formatMoney(a.totalCost)}</strong>
                      <Badge size="sm" tone={st.tone} dot>
                        {st.label}
                      </Badge>
                    </span>
                  </motion.button>
                )
              })}
            </AnimatePresence>
          </div>
        )}
        <Pager page={page} pageSize={PAGE_SIZE} total={query.data?.meta.total ?? 0} onPage={setPage} />
      </div>
      <AdjustmentDialog key={open ?? 'none'} uuid={open} onClose={() => setOpen(null)} />
      <AdjustmentStudio key={`new-${creating}`} open={creating > 0 && !open} onOpenChange={(o) => !o && setCreating(0)} />
    </SettingsSection>
  )
}
