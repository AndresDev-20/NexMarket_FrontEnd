import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, PackageCheck, ReceiptText, ShieldCheck, ShieldX, Truck } from 'lucide-react'
import { Badge, Button, Input, StudioDialog, StudioFacts, StudioPreview, StudioSpacer } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDate, formatDateTime, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { useActiveSuppliers } from '../../purchases/api/purchases.api'
import { SupplierSelect } from '../../purchases/components/PurchaseUi'
import { useReturnActions } from '../api/returns.api'
import { GRADIENT, RESOLUTION, WARRANTY_STATUS, qty } from '../labels'
import p from '../../purchases/components/purchases.module.css'
import s from './returns.module.css'

const RES_ICON = { replaced: PackageCheck, credited: ReceiptText, rejected: ShieldX }
const RES_COLOR = { replaced: 'linear-gradient(135deg,#15803d,#22c55e)', credited: 'linear-gradient(135deg,#0b3fd9,#5fa8ff)', rejected: 'linear-gradient(135deg,#b91c1c,#f87171)' }

/**
 * Garantía con proveedor: el producto devuelto queda aparte. Se envía al proveedor y se resuelve con repuesto
 * (vuelve al inventario), nota crédito (baja lo que se le debe) o rechazo (pérdida). Cada paso queda auditado.
 */
export function WarrantyDialog({ warranty: w, onClose, onOpenReturn }) {
  const { can } = useAuth()
  const manage = can({ permission: 'returns.approve' })
  const active = w && ['open', 'sent'].includes(w.status)
  const suppliers = useActiveSuppliers()
  const { send, resolve } = useReturnActions()
  const [mode, setMode] = useState(null) // 'send' | 'resolve'
  const [supplierId, setSupplierId] = useState(w?.supplier?.uuid ?? '')
  const [resolution, setResolution] = useState('replaced')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState(null)
  const [key] = useState(() => crypto.randomUUID())
  const busy = send.isPending || resolve.isPending

  const submit = async () => {
    setError(null)
    if (mode === 'send' && !supplierId) return setError('Elige el proveedor que recibe la garantía.')
    if (mode === 'resolve' && resolution === 'credited' && !supplierId) return setError('Elige el proveedor que dio la nota crédito.')
    try {
      const body = { uuid: w.uuid, idempotencyKey: `${key}-${mode}`, ...(supplierId && { supplierId }), ...(notes.trim() && { notes: notes.trim() }) }
      if (mode === 'send') await send.mutateAsync(body)
      else await resolve.mutateAsync({ ...body, resolution, version: w.version })
      onClose()
    } catch (err) {
      setError(toApiError(err).message)
    }
    return undefined
  }

  return (
    <StudioDialog
      open={Boolean(w)}
      onOpenChange={(v) => !v && !busy && onClose()}
      kicker="Garantía con proveedor"
      kickerIcon={<ShieldCheck size={16} />}
      preview={
        w && (
          <StudioPreview
            media={<ShieldCheck size={28} />}
            mediaStyle={{ background: w.status === 'resolved' ? RES_COLOR[w.resolution] : w.status === 'cancelled' ? GRADIENT.voided : GRADIENT.warranty, color: '#fff' }}
            title={w.product.name}
            subtitle={w.supplier?.name ?? 'Sin proveedor asignado'}
            highlight={{ label: 'Costo en garantía', value: formatMoney(w.totalCost), badge: w.status === 'resolved' ? RESOLUTION[w.resolution].label : WARRANTY_STATUS[w.status].label, tone: w.status === 'resolved' && w.resolution !== 'rejected' ? 'good' : 'low' }}
            chips={[{ key: 'q', label: `${qty(w.quantity)} und.` }, { key: 'r', label: w.saleReturn.number }, { key: 's', label: `Venta ${w.sale.number}` }]}
          />
        )
      }
      step="ver"
      eyebrow={w?.saleReturn.number}
      title={w ? `${qty(w.quantity)} × ${w.product.name}` : 'Garantía'}
      description={w ? `Devuelto el ${formatDate(w.saleReturn.date)} · ${w.saleReturn.reason}` : null}
      asideNote="El costo queda en «Mercancía en garantía» hasta que el proveedor responda."
      footer={
        w && (
          <>
            {mode ? (
              <Button variant="ghost" onClick={() => (setMode(null), setError(null))} disabled={busy}>
                Volver
              </Button>
            ) : (
              onOpenReturn && (
                <Button variant="ghost" onClick={() => onOpenReturn(w.saleReturn.uuid)}>
                  Ver devolución
                </Button>
              )
            )}
            <StudioSpacer />
            {!mode && manage && w.status === 'open' && (
              <Button variant="secondary" iconLeft={<Truck />} onClick={() => setMode('send')}>
                Enviar al proveedor
              </Button>
            )}
            {!mode && manage && active && (
              <Button iconLeft={<Check />} onClick={() => setMode('resolve')}>
                Resolver
              </Button>
            )}
            {mode && (
              <Button iconLeft={<Check />} onClick={submit} loading={busy}>
                {mode === 'send' ? 'Marcar como enviada' : `Resolver: ${RESOLUTION[resolution].label.toLowerCase()}`}
              </Button>
            )}
            {!mode && !(manage && active) && <Button onClick={onClose}>Cerrar</Button>}
          </>
        )
      }
    >
      {w && (
        <AnimatePresence mode="wait" initial={false}>
          {!mode ? (
            <motion.div key="info" className={p.editor} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Badge tone={WARRANTY_STATUS[w.status].tone} dot>
                  {WARRANTY_STATUS[w.status].label}
                </Badge>
                {w.resolution && <Badge tone="info">{RESOLUTION[w.resolution].label}</Badge>}
              </div>
              <StudioFacts
                items={[
                  { label: 'Producto', value: `${w.product.name}${w.product.sku ? ` · ${w.product.sku}` : ''}` },
                  { label: 'Proveedor', value: w.supplier?.name ?? 'Sin asignar' },
                  { label: 'Costo unitario', value: formatMoney(w.unitCost) },
                  { label: 'Registrada', value: `${formatDateTime(w.createdAt)} · ${w.createdBy}` },
                  { label: 'Enviada', value: w.sentAt ? formatDateTime(w.sentAt) : null },
                  { label: 'Resuelta', value: w.resolvedAt ? `${formatDateTime(w.resolvedAt)} · ${w.resolvedBy}` : null },
                  { label: 'Notas', value: w.notes, wide: true },
                ]}
              />
            </motion.div>
          ) : (
            <motion.div key={mode} className={p.editor} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              {mode === 'resolve' && (
                <div className={s.refunds} role="radiogroup" aria-label="Cómo se resolvió">
                  {Object.entries(RESOLUTION).map(([k, r]) => {
                    const Icon = RES_ICON[k]
                    return (
                      <button key={k} type="button" role="radio" aria-checked={resolution === k} className={cn(s.refund, resolution === k && s['refund--on'])} onClick={() => setResolution(k)}>
                        <span className={s.refund__icon} style={{ background: RES_COLOR[k] }}>
                          <Icon size={20} />
                        </span>
                        <span>
                          <strong>{r.label}</strong>
                          <small>{r.hint}</small>
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
              {(mode === 'send' || resolution === 'credited' || !w.supplier) && <SupplierSelect suppliers={suppliers} value={supplierId} onChange={setSupplierId} label={mode === 'send' ? 'Proveedor que recibe' : 'Proveedor'} />}
              {mode === 'resolve' && resolution === 'credited' && <span className={p.muted}>Se crea una nota crédito NCP- por {formatMoney(w.totalCost)} que baja lo que se le debe al proveedor (no puede superarlo).</span>}
              <Input label="Notas" placeholder="Opcional · guía de envío, número de caso del proveedor…" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={255} />
              {error && (
                <p className={p.overdue} role="alert">
                  {error}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </StudioDialog>
  )
}
