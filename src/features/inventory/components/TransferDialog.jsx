import { useCallback, useState } from 'react'
import { ArrowLeftRight, ArrowRight, Ban, PackageCheck, Printer, Send, Undo2 } from 'lucide-react'
import { Badge, Button, ConfirmDialog, Input, Skeleton, StudioDialog, StudioFacts, StudioPreview, StudioSection, StudioSpacer, StudioTiles } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDateTime, formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { useInventoryActions, useTransfer } from '../api/inventory.api'
import { Segmented } from './InvUi'
import { TRANSFER_STATUS, num, qty } from '../labels'
import { DocTicket, TicketItem, TicketMeta, TicketNote, TicketSection, TicketSign, TicketTotal } from '../../documents/components/Ticket'
import { PdfButton } from '../../documents/components/PdfButton'
import s from '../pages/inventory.module.css'

/** Ficha del traslado: enviar (borrador), recibir con diferencias (en tránsito) o anular. */
/** Traslado en tirilla con la plantilla: acompaña la mercancía y se firma al entregar y al recibir. */
function TransferTicket({ t, onDone }) {
  return (
    <DocTicket onDone={onDone} title="Traslado entre sucursales" number={t.number} date={t.createdAt} voided={t.status === 'canceled' && 'TRASLADO ANULADO'}>
      <TicketMeta
        rows={[
          ['Sale de', t.from.name],
          ['Llega a', t.to.name],
          ['Estado', TRANSFER_STATUS[t.status]?.label ?? t.status],
          ['Creó', t.createdBy],
          ['Envió', t.sentBy],
          ['Recibió', t.receivedBy],
        ]}
      />
      <TicketSection title="Productos">
        {t.lines.map((l, i) => (
          <TicketItem
            key={i}
            name={l.product.name}
            code={l.product.sku}
            detail={`Enviado ${qty(l.qtySent)} ${l.product.unit ?? ''}`}
            value={l.qtyReceived === null || l.qtyReceived === undefined ? '' : `Recibido ${qty(l.qtyReceived)}`}
            note={l.difference !== null && l.difference !== undefined && num(l.difference) !== 0 ? `Diferencia ${qty(l.difference)}${l.differenceReason ? ` · ${l.differenceReason}` : ''}` : null}
          />
        ))}
      </TicketSection>
      {num(t.totalCost) > 0 && <TicketTotal label="VALOR AL COSTO" value={formatMoney(t.totalCost)} />}
      {t.notes && <TicketNote>Obs.: {t.notes}</TicketNote>}
      <TicketSign label="Entrega" />
      <TicketSign label="Transporta" />
      <TicketSign label="Recibe" />
    </DocTicket>
  )
}


export function TransferDialog({ uuid, onClose }) {
  const { can } = useAuth()
  const q = useTransfer(uuid)
  const { sendTransfer, receiveTransfer, cancelTransfer } = useInventoryActions()
  const [confirm, setConfirm] = useState(null)
  const [printing, setPrinting] = useState(false)
  const stopPrint = useCallback(() => setPrinting(false), [])
  const [received, setReceived] = useState({})
  const [reasons, setReasons] = useState({})
  const [action, setAction] = useState('return')
  const [sendKey] = useState(() => crypto.randomUUID())
  const [receiveKey] = useState(() => crypto.randomUUID())
  const t = q.data
  const st = t ? TRANSFER_STATUS[t.status] : null
  const receiving = t?.status === 'in_transit' && t.canReceive && can({ permission: 'inventory.transfer_receive' })
  const valueOf = (l) => received[l.product.uuid] ?? String(num(l.qtySent))
  const missing = t ? t.lines.filter((l) => num(valueOf(l)) < num(l.qtySent)) : []

  const run = async (fn) => {
    try {
      await fn()
    } catch {
      // el aviso lo muestra la mutación
    }
    setConfirm(null)
  }
  const doReceive = () =>
    run(() =>
      receiveTransfer.mutateAsync({
        uuid,
        idempotencyKey: receiveKey,
        differenceAction: action,
        lines: t.lines.map((l) => ({ productId: l.product.uuid, qtyReceived: String(num(valueOf(l))), reason: reasons[l.product.uuid] || null })),
      }),
    )

  return (
    <>
      <StudioDialog
        open={Boolean(uuid)}
        onOpenChange={(o) => !o && onClose()}
        kicker="Traslado"
        kickerIcon={<ArrowLeftRight size={16} />}
        preview={
          t && (
            <StudioPreview
              media={<ArrowLeftRight size={28} />}
              mediaStyle={{ background: 'linear-gradient(135deg,#d97706,#fbbf24)', color: '#fff' }}
              title={t.number}
              subtitle={`${t.from?.name} → ${t.to?.name}`}
              highlight={{ label: 'Valor enviado', value: num(t.totalCost) ? formatMoney(t.totalCost) : '—', badge: st.label, tone: t.status === 'received' ? 'good' : t.status === 'canceled' ? 'loss' : 'low' }}
            />
          )
        }
        step="ver"
        eyebrow={t?.number}
        title={t ? `${t.from?.name} → ${t.to?.name}` : 'Traslado'}
        description={t?.notes}
        loading={!t}
        asideNote="Sale al costo promedio del origen y entra al destino con ese mismo costo."
        footer={
          t && (
            <>
              {t.status === 'draft' && t.canSend && can({ permission: 'inventory.transfer' }) && (
                <Button variant="ghost" iconLeft={<Ban />} onClick={() => setConfirm('cancel')}>
                  Anular
                </Button>
              )}
              <StudioSpacer />
              <Button variant="ghost" iconLeft={<Printer />} onClick={() => setPrinting(true)}>
                Imprimir
              </Button>
              <PdfButton type="transfer" uuid={t.uuid} />
              {t.status === 'draft' && t.canSend && can({ permission: 'inventory.transfer' }) && (
                <Button iconLeft={<Send />} onClick={() => setConfirm('send')}>
                  Enviar
                </Button>
              )}
              {receiving && (
                <Button iconLeft={<PackageCheck />} onClick={() => setConfirm('receive')}>
                  Confirmar recepción
                </Button>
              )}
              {!['draft', 'in_transit'].includes(t.status) && (
                <Button variant="secondary" onClick={onClose}>
                  Cerrar
                </Button>
              )}
            </>
          )
        }
      >
        {!t ? (
          <Skeleton height={240} radius={16} />
        ) : (
          <div className={s.stack}>
            <div className={s.filters}>
              <Badge tone={st.tone} dot>
                {st.label}
              </Badge>
              {t.differenceAction && <Badge tone={t.differenceAction === 'return' ? 'info' : 'danger'}>{t.differenceAction === 'return' ? 'Faltantes devueltos al origen' : 'Faltantes como pérdida'}</Badge>}
            </div>
            <StudioTiles
              items={[
                { key: 'lines', label: 'Productos', value: String(t.lines.length) },
                { key: 'units', label: 'Unidades enviadas', value: qty(t.lines.reduce((a, l) => a + num(l.qtySent), 0)) },
                { key: 'value', label: 'Valor', value: num(t.totalCost) ? formatMoney(t.totalCost) : 'Al enviar' },
              ]}
            />
            {t.status === 'in_transit' && !t.canReceive && <Notice icon={<ArrowRight size={16} />}>En camino. Lo confirma el personal de {t.to?.name} cuando llegue.</Notice>}
            {receiving && <Notice icon={<PackageCheck size={16} />}>Cuenta lo que llegó. Si algo falta, escribe cuánto llegó y por qué.</Notice>}
            <StudioSection icon={<PackageCheck size={18} />} title="Productos">
              <div className={s.lines}>
                {t.lines.map((l) => {
                  const diff = l.difference !== null ? num(l.difference) : null
                  return (
                    <div key={l.product.uuid} className={s.line} style={{ gridTemplateColumns: receiving ? 'minmax(0,1fr) auto auto' : 'minmax(0,1fr) auto' }}>
                      <span className={s.line__name}>
                        <strong>{l.product.name}</strong>
                        <small>
                          {l.product.sku} · enviado {qty(l.qtySent)} {l.product.unit.toLowerCase()}
                          {l.unitCost && ` · ${formatMoney(l.unitCost, { decimals: num(l.unitCost) % 1 ? 2 : 0 })} c/u`}
                          {l.differenceReason && ` · ${l.differenceReason}`}
                        </small>
                      </span>
                      {receiving ? (
                        <>
                          <Input aria-label={`Recibido de ${l.product.name}`} className={s.line__qty} inputClassName="nx-num" inputMode="decimal" value={valueOf(l)} onChange={(e) => setReceived((r) => ({ ...r, [l.product.uuid]: e.target.value }))} />
                          {num(valueOf(l)) < num(l.qtySent) && (
                            <Input aria-label={`Motivo de la diferencia de ${l.product.name}`} placeholder="¿Qué pasó?" value={reasons[l.product.uuid] ?? ''} onChange={(e) => setReasons((r) => ({ ...r, [l.product.uuid]: e.target.value }))} />
                          )}
                        </>
                      ) : (
                        <strong className={cn('nx-num', diff > 0 && s.out)}>
                          {l.qtyReceived === null ? `${qty(l.qtySent)} ${l.product.unit.toLowerCase()}` : diff > 0 ? `Llegaron ${qty(l.qtyReceived)} (faltan ${qty(diff)})` : `Llegaron ${qty(l.qtyReceived)}`}
                        </strong>
                      )}
                    </div>
                  )
                })}
              </div>
            </StudioSection>
            {receiving && missing.length > 0 && (
              <StudioSection icon={<Undo2 size={18} />} title="¿Qué pasa con lo que no llegó?">
                <Segmented
                  options={[
                    { value: 'return', label: 'Vuelve al origen' },
                    { value: 'loss', label: 'Se perdió' },
                  ]}
                  value={action}
                  onChange={setAction}
                  layoutId="transfer-diff"
                  label="Faltantes"
                />
                <p className={s.muted}>{action === 'return' ? `Las unidades que faltan se suman de nuevo a ${t.from?.name}.` : 'Las unidades que faltan se registran como pérdida (no vuelven a ninguna sucursal).'}</p>
              </StudioSection>
            )}
            <StudioFacts
              items={[
                { label: 'Creó', value: t.createdBy ? `${t.createdBy} · ${formatDateTime(t.createdAt)}` : null },
                { label: 'Envió', value: t.sentBy ? `${t.sentBy} · ${formatDateTime(t.sentAt)}` : null },
                { label: 'Recibió', value: t.receivedBy ? `${t.receivedBy} · ${formatDateTime(t.receivedAt)}` : null },
              ]}
            />
          </div>
        )}
      </StudioDialog>
      {printing && t && <TransferTicket t={t} onDone={stopPrint} />}
      <ConfirmDialog
        open={confirm === 'send'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`¿Enviar ${t?.number}?`}
        description={`Se descuentan ya las existencias de ${t?.from?.name}. ${t?.to?.name} las sumará cuando confirme la recepción.`}
        confirmLabel="Enviar"
        tone="primary"
        loading={sendTransfer.isPending}
        onConfirm={() => run(() => sendTransfer.mutateAsync({ uuid, idempotencyKey: sendKey }))}
      />
      <ConfirmDialog
        open={confirm === 'receive'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`¿Confirmar la recepción de ${t?.number}?`}
        description={missing.length ? `Faltan unidades en ${missing.length} ${missing.length === 1 ? 'producto' : 'productos'}: ${action === 'return' ? 'volverán al origen' : 'se registran como pérdida'}.` : 'Llegó todo completo: se suman las existencias en esta sucursal.'}
        confirmLabel="Confirmar recepción"
        tone="primary"
        loading={receiveTransfer.isPending}
        onConfirm={doReceive}
      />
      <ConfirmDialog
        open={confirm === 'cancel'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`¿Anular ${t?.number}?`}
        description="El borrador queda anulado; no se mueve nada."
        confirmLabel="Anular"
        requireReason
        loading={cancelTransfer.isPending}
        onConfirm={(reason) => run(() => cancelTransfer.mutateAsync({ uuid, reason }))}
      />
    </>
  )
}
