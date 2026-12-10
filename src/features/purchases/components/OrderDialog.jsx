import { useState } from 'react'
import { Ban, Check, ClipboardList, Lock, PackageCheck } from 'lucide-react'
import { Badge, Button, ConfirmDialog, Skeleton, StudioDialog, StudioFacts, StudioPreview, StudioSection, StudioSpacer, StudioTiles } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDate, formatDateTime, formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { useOrder, usePurchaseActions } from '../api/purchases.api'
import { ORDER_STATUS, RECEIPT_STATUS, num, qty, termsText } from '../labels'
import { GRADIENT } from '../sections'
import s from './purchases.module.css'

/** Ficha de la orden: qué se pidió, qué ha llegado y qué falta. Desde aquí se aprueba, se recibe, se cierra o se anula. */
export function OrderDialog({ uuid, onClose, onReceive, onOpenReceipt }) {
  const { can } = useAuth()
  const q = useOrder(uuid)
  const { approveOrder, closeOrder, voidOrder } = usePurchaseActions()
  const [confirm, setConfirm] = useState(null)
  const o = q.data
  const st = o ? ORDER_STATUS[o.status] : null
  const isOpen = o && ['approved', 'partially_received'].includes(o.status)
  const hasReceipts = o?.receipts.some((r) => r.status === 'confirmed')
  const pendingUnits = o ? o.lines.reduce((a, l) => a + num(l.qtyPending), 0) : 0

  const run = async (fn) => {
    try {
      await fn()
    } catch {
      // el aviso lo muestra la mutación
    }
    setConfirm(null)
  }

  return (
    <>
      <StudioDialog
        open={Boolean(uuid)}
        onOpenChange={(v) => !v && onClose()}
        kicker="Orden de compra"
        kickerIcon={<ClipboardList size={16} />}
        preview={
          o && (
            <StudioPreview
              media={<ClipboardList size={28} />}
              mediaStyle={{ background: o.status === 'voided' ? GRADIENT.voided : GRADIENT.order, color: '#fff' }}
              title={o.number}
              subtitle={o.supplier.name}
              highlight={{ label: 'Total de la orden', value: formatMoney(o.total), badge: st.label, tone: o.status === 'voided' ? 'loss' : o.status === 'received' ? 'good' : 'info' }}
              chips={o.lines.slice(0, 6).map((l) => ({ key: l.uuid, label: `${qty(l.qtyOrdered)} ${l.product.name}` }))}
            />
          )
        }
        step="ver"
        eyebrow={o?.number}
        title={o ? o.supplier.name : 'Orden de compra'}
        description={o ? `${o.branch.name} · ${termsText(o.paymentTerms, o.creditDays)}${o.expectedDate ? ` · entrega ${formatDate(o.expectedDate)}` : ''}` : null}
        loading={!o}
        asideNote="La orden no mueve inventario: las existencias suben con cada recepción."
        footer={
          o && (
            <>
              {['draft', 'approved'].includes(o.status) && !hasReceipts && can({ permission: 'purchases.void' }) && (
                <Button variant="ghost" iconLeft={<Ban />} onClick={() => setConfirm('void')}>
                  Anular
                </Button>
              )}
              {isOpen && can({ permission: 'purchases.manage' }) && (
                <Button variant="ghost" iconLeft={<Lock />} onClick={() => setConfirm('close')}>
                  Cerrar
                </Button>
              )}
              <StudioSpacer />
              {o.status === 'draft' && can({ permission: 'purchases.approve' }) && (
                <Button iconLeft={<Check />} onClick={() => setConfirm('approve')}>
                  Aprobar
                </Button>
              )}
              {isOpen && can({ permission: 'purchases.receive' }) && (
                <Button iconLeft={<PackageCheck />} onClick={() => onReceive(o)}>
                  Recibir mercancía
                </Button>
              )}
              {!isOpen && o.status !== 'draft' && (
                <Button variant="secondary" onClick={onClose}>
                  Cerrar ventana
                </Button>
              )}
            </>
          )
        }
      >
        {!o ? (
          <Skeleton height={240} radius={16} />
        ) : (
          <div className={s.editor}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Badge tone={st.tone} dot>
                {st.label}
              </Badge>
            </div>
            <StudioTiles
              items={[
                { key: 'lines', label: 'Productos', value: String(o.lines.length) },
                { key: 'sub', label: 'Subtotal sin IVA', value: formatMoney(o.subtotal) },
                { key: 'tax', label: 'IVA', value: formatMoney(o.taxTotal) },
                { key: 'pending', label: 'Unidades por llegar', value: ['closed', 'voided'].includes(o.status) ? '—' : qty(pendingUnits), tone: pendingUnits > 0 && isOpen ? 'low' : undefined },
              ]}
            />
            {o.status === 'draft' && <Notice icon={<Check size={16} />}>Está en borrador. Apruébala para poder recibir la mercancía.</Notice>}
            <StudioSection icon={<PackageCheck size={18} />} title="Productos" text="Pedido, recibido y lo que falta por llegar.">
              <div className={s.rows}>
                {o.lines.map((l) => {
                  const pending = num(l.qtyPending)
                  const done = num(l.qtyReceived) >= num(l.qtyOrdered)
                  return (
                    <div key={l.uuid} className={s.alloc} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
                      <span className={s.alloc__text}>
                        <strong>{l.product.name}</strong>
                        <small>
                          {qty(l.qtyOrdered)} {num(l.factor) > 1 ? l.unit.name.toLowerCase() : 'und'}
                          {num(l.factor) > 1 && ` × ${qty(l.factor)}`} · {formatMoney(l.unitCost, { decimals: 2 })} c/u
                          {num(l.discountPct) > 0 && ` · desc. ${num(l.discountPct)} %`}
                        </small>
                      </span>
                      <span style={{ textAlign: 'right' }}>
                        <strong className="nx-num">{formatMoney(l.lineTotal)}</strong>
                        <small className={cn(s.muted, 'nx-num')} style={{ display: 'block', fontSize: 12 }}>
                          {o.status === 'draft' ? 'Sin aprobar' : done ? `Recibido ${qty(l.qtyReceived)} ✓` : <span className={pending > 0 && isOpen ? s.overdue : undefined}>Llegó {qty(l.qtyReceived)} · faltan {qty(pending)}</span>}
                        </small>
                      </span>
                    </div>
                  )
                })}
              </div>
            </StudioSection>
            {o.receipts.length > 0 && (
              <StudioSection icon={<PackageCheck size={18} />} title="Recepciones de esta orden">
                <div className={s.rows}>
                  {o.receipts.map((r) => (
                    <button key={r.uuid} type="button" className={`${s.alloc} ${s.docButton}`} style={{ gridTemplateColumns: 'minmax(0,1fr) auto auto' }} onClick={() => onOpenReceipt?.(r.uuid)}>
                      <span className={s.alloc__text}>
                        <strong>{r.number}</strong>
                        <small>{formatDate(r.date)}</small>
                      </span>
                      <strong className="nx-num">{formatMoney(r.total)}</strong>
                      <Badge size="sm" tone={RECEIPT_STATUS[r.status].tone} dot>
                        {RECEIPT_STATUS[r.status].label}
                      </Badge>
                    </button>
                  ))}
                </div>
              </StudioSection>
            )}
            <StudioFacts
              items={[
                { label: 'Creó', value: o.createdBy ? `${o.createdBy} · ${formatDateTime(o.createdAt)}` : null },
                { label: 'Aprobó', value: o.approvedBy ? `${o.approvedBy} · ${formatDateTime(o.approvedAt)}` : null },
                { label: 'Nota', value: o.notes, wide: true },
              ]}
            />
          </div>
        )}
      </StudioDialog>
      <ConfirmDialog
        open={confirm === 'approve'}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={`¿Aprobar ${o?.number}?`}
        description="Con la orden aprobada ya se puede recibir la mercancía."
        confirmLabel="Aprobar"
        tone="primary"
        loading={approveOrder.isPending}
        onConfirm={() => run(() => approveOrder.mutateAsync({ uuid }))}
      />
      <ConfirmDialog
        open={confirm === 'close'}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={`¿Cerrar ${o?.number}?`}
        description={pendingUnits > 0 ? `Faltan ${qty(pendingUnits)} unidades por llegar. Al cerrarla ya no se espera nada más de esta orden.` : 'La orden queda cerrada.'}
        confirmLabel="Cerrar orden"
        tone="primary"
        loading={closeOrder.isPending}
        onConfirm={() => run(() => closeOrder.mutateAsync({ uuid }))}
      />
      <ConfirmDialog
        open={confirm === 'void'}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={`¿Anular ${o?.number}?`}
        description="La orden queda anulada y conserva su número. No mueve inventario ni dinero."
        confirmLabel="Anular"
        requireReason
        loading={voidOrder.isPending}
        onConfirm={(reason) => run(() => voidOrder.mutateAsync({ uuid, reason }))}
      />
    </>
  )
}
