import { useState } from 'react'
import { Check, Eye, ShieldX, SlidersHorizontal } from 'lucide-react'
import { Badge, Button, ConfirmDialog, Skeleton, StudioDialog, StudioFacts, StudioPreview, StudioSection, StudioSpacer, StudioTiles } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDateTime, formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { useAdjustment, useInventoryActions } from '../api/inventory.api'
import { ADJ_STATUS, num, qty, reasonLabel } from '../labels'
import s from '../pages/inventory.module.css'

/** Ficha de un ajuste: líneas, valor y, si está pendiente, aprobar o rechazar (con motivo). */
export function AdjustmentDialog({ uuid, onClose }) {
  const { can } = useAuth()
  const q = useAdjustment(uuid)
  const { approveAdjustment, rejectAdjustment } = useInventoryActions()
  const [confirm, setConfirm] = useState(null)
  const [key] = useState(() => crypto.randomUUID())
  const a = q.data
  const st = a ? ADJ_STATUS[a.status] : null
  const canDecide = a?.status === 'pending' && can({ permission: 'inventory.adjust_approve' })

  const approve = async () => {
    try {
      await approveAdjustment.mutateAsync({ uuid, idempotencyKey: key })
    } catch {
      // el aviso lo muestra la mutación
    }
    setConfirm(null)
  }
  const reject = async (reason) => {
    try {
      await rejectAdjustment.mutateAsync({ uuid, reason })
    } catch {
      // idem
    }
    setConfirm(null)
  }

  return (
    <>
      <StudioDialog
        open={Boolean(uuid)}
        onOpenChange={(o) => !o && onClose()}
        kicker="Ajuste de inventario"
        kickerIcon={<Eye size={16} />}
        preview={
          a && (
            <StudioPreview
              media={<SlidersHorizontal size={28} />}
              mediaStyle={{ background: 'var(--nx-grad-brand)', color: '#fff' }}
              title={a.number}
              subtitle={`${reasonLabel(a.reason)} · ${a.branch?.name ?? ''}`}
              highlight={{ label: 'Valor', value: formatMoney(a.totalCost), badge: st.label, tone: a.status === 'approved' ? 'good' : a.status === 'pending' ? 'low' : 'loss' }}
            />
          )
        }
        step="ver"
        eyebrow={a?.number}
        title={a ? reasonLabel(a.reason) : 'Ajuste'}
        description={a?.notes}
        loading={!a}
        footer={
          <>
            <StudioSpacer />
            {canDecide ? (
              <>
                <Button variant="secondary" iconLeft={<ShieldX />} onClick={() => setConfirm('reject')}>
                  Rechazar
                </Button>
                <Button iconLeft={<Check />} onClick={() => setConfirm('approve')}>
                  Aprobar y aplicar
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={onClose}>
                Cerrar
              </Button>
            )}
          </>
        }
      >
        {!a ? (
          <Skeleton height={200} radius={16} />
        ) : (
          <div className={s.stack}>
            <div className={s.filters}>
              <Badge tone={st.tone} dot>
                {st.label}
              </Badge>
            </div>
            {a.status === 'pending' && <Notice icon={<SlidersHorizontal size={16} />}>Este ajuste todavía no cambia las existencias: se aplicará cuando alguien con permiso lo apruebe.</Notice>}
            <StudioTiles
              items={[
                { key: 'value', label: 'Valor', value: formatMoney(a.totalCost) },
                { key: 'lines', label: 'Productos', value: String(a.lines.length) },
                { key: 'units', label: 'Unidades', value: qty(a.lines.reduce((acc, l) => acc + num(l.quantity), 0)) },
              ]}
            />
            <StudioSection icon={<SlidersHorizontal size={18} />} title="Productos">
              <div className={s.lines}>
                {a.lines.map((l) => (
                  <div key={`${l.product.uuid}-${l.direction}`} className={s.line} style={{ gridTemplateColumns: 'minmax(0,1fr) auto auto' }}>
                    <span className={s.line__name}>
                      <strong>{l.product.name}</strong>
                      <small>
                        {l.product.sku} · {formatMoney(l.unitCost, { decimals: num(l.unitCost) % 1 ? 2 : 0 })} c/u
                      </small>
                    </span>
                    <strong className={cn('nx-num', l.direction === 'in' ? s.in : s.out)}>
                      {l.direction === 'in' ? '+' : '−'}
                      {qty(l.quantity)} {l.product.unit.toLowerCase()}
                    </strong>
                    <span className={cn(s.line__val, 'nx-num')}>{formatMoney(l.totalCost)}</span>
                  </div>
                ))}
              </div>
            </StudioSection>
            <StudioFacts
              items={[
                { label: 'Sucursal', value: a.branch?.name },
                { label: 'Fecha', value: formatDateTime(a.createdAt) },
                { label: 'Registró', value: a.createdBy },
                { label: a.status === 'rejected' ? 'Rechazó' : 'Aprobó', value: a.approvedBy ? `${a.approvedBy} · ${formatDateTime(a.approvedAt)}` : null },
                { label: a.status === 'rejected' ? 'Motivo del rechazo' : 'Nota de aprobación', value: a.decisionNotes, wide: true },
              ]}
            />
          </div>
        )}
      </StudioDialog>
      <ConfirmDialog
        open={confirm === 'approve'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`¿Aprobar ${a?.number}?`}
        description="Se aplica ya: las existencias cambian y las salidas se valoran al costo promedio de este momento."
        confirmLabel="Aprobar y aplicar"
        tone="primary"
        loading={approveAdjustment.isPending}
        onConfirm={approve}
      />
      <ConfirmDialog
        open={confirm === 'reject'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`¿Rechazar ${a?.number}?`}
        description="No se moverán existencias. El motivo queda en el documento y en la auditoría."
        confirmLabel="Rechazar"
        requireReason
        reasonLabel="Motivo del rechazo"
        loading={rejectAdjustment.isPending}
        onConfirm={reject}
      />
    </>
  )
}
