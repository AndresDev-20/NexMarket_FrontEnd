import { HandCoins, Receipt } from 'lucide-react'
import { Button, Skeleton, StudioDialog, StudioFacts, StudioPreview, StudioSection, StudioSpacer } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDate, formatDateTime, formatMoney } from '../../../lib/format'
import { usePayment } from '../api/purchases.api'
import { GRADIENT } from '../sections'
import s from './purchases.module.css'

/** Comprobante de pago a proveedor: medio, referencia y a qué facturas se aplicó. */
export function PaymentDialog({ uuid, onClose, onOpenReceipt, onOpenStatement }) {
  const q = usePayment(uuid)
  const p = q.data
  return (
    <StudioDialog
      open={Boolean(uuid)}
      onOpenChange={(v) => !v && onClose()}
      kicker="Pago a proveedor"
      kickerIcon={<HandCoins size={16} />}
      preview={
        p && (
          <StudioPreview
            media={<HandCoins size={28} />}
            mediaStyle={{ background: GRADIENT.payment, color: '#fff' }}
            title={p.number}
            subtitle={p.supplier.name}
            highlight={{ label: 'Valor pagado', value: formatMoney(p.amount), badge: p.method?.name, tone: 'good' }}
          />
        )
      }
      step="ver"
      eyebrow={p?.number}
      title={p?.supplier.name ?? 'Pago'}
      description={p ? `${formatDate(p.date)} · ${p.method?.name ?? ''}${p.reference ? ` · ref. ${p.reference}` : ''}` : null}
      loading={!p}
      asideNote="El pago disminuye la deuda con el proveedor y queda su asiento contable."
      footer={
        p && (
          <>
            <Button variant="ghost" onClick={() => onOpenStatement(p.supplier.uuid)}>
              Estado de cuenta
            </Button>
            <StudioSpacer />
            <Button variant="secondary" onClick={onClose}>
              Cerrar
            </Button>
          </>
        )
      }
    >
      {!p ? (
        <Skeleton height={200} radius={16} />
      ) : (
        <div className={s.editor}>
          <StudioSection icon={<Receipt size={18} />} title="Facturas pagadas" text="A qué recepciones se aplicó este pago.">
            <div className={s.rows}>
              {p.allocations.map((a) => (
                <button key={a.receipt.uuid} type="button" className={cn(s.alloc, s.docButton)} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }} onClick={() => onOpenReceipt(a.receipt.uuid)}>
                  <span className={s.alloc__text}>
                    <strong>{a.receipt.number}</strong>
                    <small className="nx-num">Total de la compra {formatMoney(a.receipt.total)}</small>
                  </span>
                  <strong className="nx-num">{formatMoney(a.amount, { decimals: 2 })}</strong>
                </button>
              ))}
            </div>
          </StudioSection>
          <StudioFacts
            items={[
              { label: 'Registró', value: p.createdBy ? `${p.createdBy} · ${formatDateTime(p.createdAt)}` : null },
              { label: 'Sucursal', value: p.branch?.name },
              { label: 'Referencia', value: p.reference },
              { label: 'Nota', value: p.notes, wide: true },
            ]}
          />
        </div>
      )}
    </StudioDialog>
  )
}
