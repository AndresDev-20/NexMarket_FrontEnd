import { useState } from 'react'
import { Ban, CreditCard, Handshake, Printer, Receipt, ShoppingBag, Undo2 } from 'lucide-react'
import { Badge, Button, ConfirmDialog, Skeleton, StudioDialog, StudioFacts, StudioPreview, StudioSection, StudioSpacer, StudioTiles } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDateTime, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { SupervisorAuthorizationDialog } from '../../access/components/SupervisorAuthorizationDialog'
import { Notice } from '../../settings/components/SettingsSection'
import { SaleTicket } from '../../pos/components/PosParts'
import { ReturnFlow } from '../../returns/components/ReturnFlow'
import { useSale, useVoidSale } from '../api/sales.api'
import s from '../pages/sales.module.css'
import { HistoryButton } from '../../audit/components/HistoryButton'
import { PdfButton } from '../../documents/components/PdfButton'

const num = (v) => Number(v) || 0
const qty = (v) => num(v).toLocaleString('es-CO', { maximumFractionDigits: 3 })

/**
 * Ficha de la venta (comprobante interno): productos, pagos y totales; reimprimir y anular (D-07: el mismo día
 * con el turno abierto; sin permiso se pide el PIN de un supervisor). La venta nunca se borra.
 */
export function SaleDialog({ uuid, onClose }) {
  const { can } = useAuth()
  const q = useSale(uuid)
  const voidSale = useVoidSale()
  const [confirm, setConfirm] = useState(false)
  const [pin, setPin] = useState(null) // { reason }
  const [printing, setPrinting] = useState(false)
  const [returning, setReturning] = useState(false)
  const [error, setError] = useState(null)
  const [key] = useState(() => crypto.randomUUID())
  const x = q.data
  const voided = x?.status === 'voided'
  const returnedTotal = num(x?.returnedTotal)
  const canTryVoid = x && !voided && x.session.status === 'open' && returnedTotal === 0 && can({ permission: 'sales.create' })
  const canReturn = x && !voided && can({ permission: 'returns.create' }) && x.lines.some((l) => num(l.returnedQuantity) < num(l.quantity))

  const doVoid = async (reason, authorizationToken) => {
    setError(null)
    try {
      await voidSale.mutateAsync({ uuid, idempotencyKey: key, reason, ...(authorizationToken && { authorizationToken }) })
      setConfirm(false)
      setPin(null)
    } catch (err) {
      const e = toApiError(err)
      if (e.code === 'AUTHORIZATION_REQUIRED') {
        setConfirm(false)
        setPin({ reason })
      } else {
        setConfirm(false)
        setError(e.message)
      }
    }
  }

  return (
    <>
      <StudioDialog
        open={Boolean(uuid) && !returning}
        onOpenChange={(v) => !v && onClose()}
        kicker="Comprobante de venta"
        kickerIcon={<Receipt size={16} />}
        preview={
          x && (
            <StudioPreview
              media={<ShoppingBag size={28} />}
              mediaStyle={{ background: voided ? 'linear-gradient(135deg,#64748b,#94a3b8)' : 'linear-gradient(135deg,#15803d,#22c55e)', color: '#fff' }}
              title={x.number}
              subtitle={x.customer.name}
              highlight={{ label: voided ? 'Anulada' : 'Total', value: formatMoney(x.total), badge: voided ? 'Anulada' : x.financing ? `Con ${x.financing.financier.name}` : num(x.creditTotal) > 0 ? 'A crédito' : 'Pagada', tone: voided ? 'loss' : num(x.creditTotal) > 0 ? 'low' : 'good' }}
              chips={x.payments.map((p, i) => ({ key: i, icon: <CreditCard size={12} />, label: `${p.method.name} ${formatMoney(p.amount)}` }))}
            />
          )
        }
        step="ver"
        eyebrow={x?.number}
        title={x ? `${formatMoney(x.total)} · ${x.customer.name}` : 'Venta'}
        description={x ? `${formatDateTime(x.createdAt)} · ${x.register.code} ${x.register.name} · ${x.cashier}${x.seller && x.seller !== x.cashier ? ` · vendió ${x.seller}` : ''}` : null}
        loading={!x}
        asideNote="Comprobante interno de venta: no es factura electrónica."
        footer={
          x && (
            <>
              {canTryVoid && (
                <Button variant="ghost" iconLeft={<Ban />} onClick={() => setConfirm(true)}>
                  Anular
                </Button>
              )}
              <HistoryButton entityType="sale" entityId={x.uuid} label={x.number} onBeforeNavigate={onClose} />
              <StudioSpacer />
              {canReturn && (
                <Button variant="secondary" iconLeft={<Undo2 />} onClick={() => setReturning(true)}>
                  Devolver
                </Button>
              )}
              <PdfButton type="sale" uuid={x.uuid} />
              <Button variant="secondary" iconLeft={<Printer />} onClick={() => setPrinting(true)}>
                Reimprimir
              </Button>
              <Button onClick={onClose}>Cerrar</Button>
            </>
          )
        }
      >
        {!x ? (
          <Skeleton height={260} radius={16} />
        ) : (
          <div className={s.stack}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Badge tone={voided ? 'danger' : 'success'} dot>
                {voided ? 'Anulada' : 'Completada'}
              </Badge>
              {num(x.creditTotal) > 0 && <Badge tone="warning">A crédito · vence {x.dueDate}</Badge>}
              {x.authorizedBy && <Badge tone="info">Autorizó {x.authorizedBy}</Badge>}
              {returnedTotal > 0 && <Badge tone="warning">Devuelto {formatMoney(returnedTotal)}</Badge>}
            </div>
            {voided && (
              <Notice icon={<Ban size={16} />}>
                Anulada por {x.voidedBy} el {formatDateTime(x.voidedAt)}: {x.voidReason}. Se devolvieron las existencias y el dinero salió de la caja.
              </Notice>
            )}
            {!voided && x.session.status !== 'open' && returnedTotal === 0 && <Notice icon={<Receipt size={16} />}>El turno {x.session.number} ya se cerró: esta venta ya no se anula; si el cliente trae productos, usa «Devolver».</Notice>}
            {error && (
              <p role="alert" className={s.err}>
                {error}
              </p>
            )}
            <StudioTiles
              items={[
                { key: 'sub', label: 'Subtotal', value: formatMoney(x.subtotal) },
                { key: 'tax', label: 'IVA', value: formatMoney(x.taxTotal) },
                { key: 'disc', label: 'Descuentos', value: formatMoney(x.discountTotal) },
                { key: 'change', label: num(x.creditTotal) > 0 ? 'A crédito' : 'Cambio', value: formatMoney(num(x.creditTotal) > 0 ? x.creditTotal : x.changeTotal) },
              ]}
            />
            <StudioSection icon={<ShoppingBag size={18} />} title="Productos">
              <div className={s.lines}>
                {x.lines.map((l, i) => (
                  <div key={i} className={s.line}>
                    <span className={s.line__name}>
                      <strong>{l.product.name}</strong>
                      <small>
                        {qty(l.quantity)} {l.unit.name.toLowerCase()} × {formatMoney(l.unitPrice)}
                        {l.priceOverridden && <span className={s.warn}> · precio cambiado (lista {formatMoney(l.listPrice)})</span>}
                        {num(l.discountAmount) + num(l.globalDiscount) > 0 && ` · desc. ${formatMoney(num(l.discountAmount) + num(l.globalDiscount))}`}
                        {num(l.taxRate) > 0 && ` · IVA ${num(l.taxRate)} %`}
                        {num(l.returnedQuantity) > 0 && <span className={s.warn}> · devueltas {qty(l.returnedQuantity)}</span>}
                      </small>
                    </span>
                    <strong className={cn('nx-num', voided && s.strike)}>{formatMoney(l.lineTotal)}</strong>
                  </div>
                ))}
              </div>
            </StudioSection>
            {x.financing && (
              <StudioSection icon={<Handshake size={18} />} title={`Venta con ${x.financing.financier.name}`}>
                <div className={s.lines} style={{ '--fin': x.financing.financier.color }}>
                  {[
                    ['Precio de la venta', x.total],
                    [`Recargo ${Number(x.financing.surchargePct).toLocaleString('es-CO')} % (de ${x.financing.financier.name}, no es ganancia)`, x.financing.surcharge],
                    ['Total con financiera', x.financing.totalWithSurcharge, true],
                    ['Cuota inicial (entró a la caja)', x.financing.downPayment],
                    [`El cliente le debe a ${x.financing.financier.name}`, x.financing.customerOwes],
                    [`${x.financing.financier.name} te paga`, x.financing.financed],
                  ].map(([label, value, big]) => (
                    <div key={label} className={s.line}>
                      <span className={s.line__name}>{big ? <strong>{label}</strong> : <small>{label}</small>}</span>
                      <strong className="nx-num" style={big ? { fontSize: 'var(--nx-text-lg)', color: 'var(--fin)' } : undefined}>
                        {formatMoney(value)}
                      </strong>
                    </div>
                  ))}
                </div>
              </StudioSection>
            )}
            <StudioSection icon={<CreditCard size={18} />} title="Pagos">
              <div className={s.lines}>
                {x.payments.map((p, i) => (
                  <div key={i} className={s.line}>
                    <span className={s.line__name}>
                      <strong>{x.financing && !p.financing ? `Cuota inicial · ${p.method.name}` : p.method.name}</strong>
                      <small>
                        {p.received && num(p.received) !== num(p.amount) && `Recibido ${formatMoney(p.received)} · cambio ${formatMoney(p.change)}`}
                        {p.reference && ` Ref. ${p.reference}`}
                        {p.financing && `Lo paga ${p.financing.financier.name} a la tienda`}
                      </small>
                    </span>
                    <strong className="nx-num">{formatMoney(p.amount)}</strong>
                  </div>
                ))}
              </div>
            </StudioSection>
            <StudioFacts
              items={[
                { label: 'Cliente', value: x.customer.isDefault ? 'Consumidor final' : `${x.customer.name}${x.customer.idNumber ? ` · ${x.customer.idType} ${x.customer.idNumber}` : ''}` },
                { label: 'Turno', value: `${x.session.number} (${x.session.status === 'open' ? 'abierto' : 'cerrado'})` },
                { label: 'Sucursal', value: x.branch.name },
                { label: 'Redondeo', value: num(x.roundingAdjustment) ? formatMoney(x.roundingAdjustment) : null },
                { label: 'Nota', value: x.notes, wide: true },
              ]}
            />
          </div>
        )}
      </StudioDialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`¿Anular ${x?.number}?`}
        description="Se devuelven las existencias, sale el dinero de la caja (o se quita de la cartera) y se reversa el asiento. El número queda anulado y no se reutiliza."
        confirmLabel="Anular venta"
        requireReason
        loading={voidSale.isPending}
        onConfirm={(reason) => doVoid(reason)}
      />
      {pin && (
        <SupervisorAuthorizationDialog
          open
          onOpenChange={(o) => !o && setPin(null)}
          action="sales.void"
          summary={`Anular ${x?.number} · ${formatMoney(x?.total)} · ${pin.reason}`}
          onAuthorized={(r) => doVoid(pin.reason, r.token)}
        />
      )}
      {returning && x && <ReturnFlow saleUuid={x.uuid} onClose={() => setReturning(false)} />}
      {printing && x && <SaleTicket sale={x} onDone={() => setPrinting(false)} />}
    </>
  )
}
