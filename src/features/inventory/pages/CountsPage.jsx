import { useState } from 'react'
import { motion } from 'motion/react'
import { ClipboardCheck } from 'lucide-react'
import { Badge, Button, EmptyState, ErrorState, ProgressBar, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatDateTime, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { useCounts } from '../api/inventory.api'
import { CountStudio } from '../components/CountStudio'
import { Pager, Segmented } from '../components/InvUi'
import { NewCountDialog } from '../components/NewCountDialog'
import { COUNT_STATUS } from '../labels'
import s from './inventory.module.css'

const PAGE_SIZE = 25
const SCOPE = { all: 'Toda la sucursal', categories: 'Por categorías', products: 'Productos puntuales' }

export function CountsPage() {
  const { can } = useAuth()
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(null)
  const [creating, setCreating] = useState(false)
  const query = useCounts({ page, pageSize: PAGE_SIZE, ...(status !== 'all' && { status }) })
  const rows = query.data?.data

  return (
    <SettingsSection
      title="Tomas físicas"
      description="Cuenta lo que hay en el estante y compáralo con el sistema. Las diferencias se ajustan al aprobar."
      action={
        can({ permission: 'inventory.count' }) && (
          <Button iconLeft={<ClipboardCheck />} onClick={() => setCreating(true)}>
            Nueva toma
          </Button>
        )
      }
    >
      <div className={s.stack}>
        <Segmented
          options={[
            { value: 'all', label: 'Todas' },
            { value: 'counting', label: 'Contando' },
            { value: 'review', label: 'En revisión' },
            { value: 'approved', label: 'Aprobadas' },
          ]}
          value={status}
          onChange={(v) => {
            setStatus(v)
            setPage(1)
          }}
          layoutId="count-status"
          label="Estado"
        />
        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <Skeleton height={200} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<ClipboardCheck />} title="Aún no hay tomas físicas" description="Haz una toma de toda la sucursal o de algunas categorías para confirmar que las existencias cuadran." />
        ) : (
          <div className={s.docs}>
            {rows.map((c, i) => {
              const st = COUNT_STATUS[c.status]
              return (
                <motion.button key={c.uuid} type="button" className={s.docRow} onClick={() => setOpen(c.uuid)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }} whileHover={{ y: -2 }}>
                  <span className={s.docRow__icon} style={{ background: 'linear-gradient(135deg,#7c3aed,#a78bfa)' }}>
                    <ClipboardCheck size={20} />
                  </span>
                  <span className={s.docRow__text}>
                    <strong>
                      {c.number} · {c.branch.name}
                    </strong>
                    <small>
                      {SCOPE[c.scope?.type] ?? ''} · {c.progress.counted} de {c.progress.total} contadas · {formatDateTime(c.frozenAt)}
                    </small>
                    {['counting', 'review'].includes(c.status) && (
                      <span style={{ marginTop: 6 }}>
                        <ProgressBar label="Avance del conteo" labelHidden value={c.progress.total ? (c.progress.counted / c.progress.total) * 100 : 0} />
                      </span>
                    )}
                  </span>
                  <span className={s.docRow__end}>
                    {c.status === 'approved' && <strong className="nx-num">{formatMoney(c.totalDifferenceCost)}</strong>}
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
      <CountStudio key={open ?? 'none'} uuid={open} onClose={() => setOpen(null)} />
      <NewCountDialog
        key={creating ? 'open' : 'closed'}
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(c) => {
          setCreating(false)
          setOpen(c.uuid)
        }}
      />
    </SettingsSection>
  )
}
