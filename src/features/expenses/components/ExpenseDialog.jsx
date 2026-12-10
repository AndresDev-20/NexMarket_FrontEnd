import { useCallback, useRef, useState } from 'react'
import { Ban, Eye, FileText, Printer, Receipt, Upload } from 'lucide-react'
import { Button, ConfirmDialog, Skeleton, StudioDialog, StudioFacts, StudioPreview, StudioSection, StudioSpacer, toast } from '../../../design-system'
import { formatDate, formatDateTime, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { openExpenseAttachment, useExpense, useExpenseActions } from '../api/expenses.api'
import { GRADIENT, SOURCE, today } from '../labels'
import { DocTicket, TicketMeta, TicketSection, TicketSign, TicketTotal } from '../../documents/components/Ticket'
import tk from '../../documents/components/ticket.module.css'
import { PdfButton } from '../../documents/components/PdfButton'
import s from '../../purchases/components/purchases.module.css'

/** ¿Se puede anular hoy? Desde caja: el mismo día con el turno abierto; desde otra cuenta: dentro del mismo mes. */
const voidable = (e) => e.status === 'completed' && (e.source === 'cash' ? e.date === today() && e.session?.status === 'open' : e.date.slice(0, 7) === today().slice(0, 7))

/** Ficha de un gasto: valor, categoría y cuenta, de dónde salió, soporte y anulación. */
/** Comprobante de gasto en tirilla con la plantilla: lo firma quien recibe el dinero. */
function ExpenseTicket({ e, onDone }) {
  return (
    <DocTicket onDone={onDone} title="Comprobante de gasto" number={e.number} date={e.createdAt} branch={e.branch} voided={e.status === 'voided'}>
      <TicketMeta
        rows={[
          ['Fecha', formatDate(e.date)],
          ['Categoría', e.category?.name],
          ['Pagado a', e.payee],
          ['Salió de', e.source === 'cash' ? `Caja · turno ${e.session?.number ?? ''}` : (e.method?.name ?? 'Otra cuenta')],
          ['Ref.', e.reference],
          ['Registró', e.createdBy],
        ]}
      />
      <TicketSection title="Concepto">
        <p className={tk.text}>{e.description}</p>
      </TicketSection>
      <TicketTotal value={formatMoney(e.amount)} />
      <TicketSign label="Entregó" />
      <TicketSign label="Recibió (nombre y documento)" />
    </DocTicket>
  )
}


export function ExpenseDialog({ uuid, onClose }) {
  const { can } = useAuth()
  const e = useExpense(uuid).data
  const { voidExpense, attach } = useExpenseActions()
  const [confirm, setConfirm] = useState(false)
  const [printing, setPrinting] = useState(false)
  const stopPrint = useCallback(() => setPrinting(false), [])
  const [voidKey] = useState(() => crypto.randomUUID())
  const fileRef = useRef(null)
  const voided = e?.status === 'voided'

  const upload = async (ev) => {
    const file = ev.target.files?.[0]
    ev.target.value = ''
    if (!file) return
    if (file.size > 5 * 1024 * 1024) return toast.error('El archivo pesa más de 5 MB.')
    try {
      await attach.mutateAsync({ uuid, file })
    } catch {
      // el aviso lo muestra la mutación
    }
    return undefined
  }
  const view = async () => {
    try {
      await openExpenseAttachment(uuid)
    } catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  return (
    <>
      <StudioDialog
        open={Boolean(uuid)}
        onOpenChange={(v) => !v && onClose()}
        kicker="Gasto"
        kickerIcon={<Receipt size={16} />}
        preview={
          e && (
            <StudioPreview
              media={<Receipt size={28} />}
              mediaStyle={{ background: voided ? GRADIENT.voided : e.source === 'cash' ? GRADIENT.cash : GRADIENT.account, color: '#fff' }}
              title={e.number}
              subtitle={e.category?.name}
              highlight={{ label: voided ? 'Gasto anulado' : 'Valor', value: formatMoney(e.amount), badge: voided ? 'Anulado' : SOURCE[e.source], tone: voided ? 'neutral' : 'loss' }}
              chips={[e.payee && { key: 'p', label: e.payee }, e.hasAttachment && { key: 'a', label: 'Con soporte' }].filter(Boolean)}
            />
          )
        }
        step="ver"
        eyebrow={e?.number}
        title={e?.description ?? 'Gasto'}
        description={e ? `${formatDate(e.date)} · ${e.category?.name ?? ''} · ${e.source === 'cash' ? `caja ${e.session?.number ?? ''}` : e.method?.name ?? ''}` : null}
        loading={!e}
        asideNote="El gasto queda con su asiento contable; solo se corrige anulándolo con motivo."
        footer={
          e && (
            <>
              {!voided && can({ permission: 'expenses.void' }) && voidable(e) && (
                <Button variant="ghost" iconLeft={<Ban />} onClick={() => setConfirm(true)}>
                  Anular
                </Button>
              )}
              <StudioSpacer />
              <Button variant="ghost" iconLeft={<Printer />} onClick={() => setPrinting(true)}>
                Imprimir
              </Button>
              <PdfButton type="expense" uuid={e.uuid} />
              <Button variant="secondary" onClick={onClose}>
                Cerrar
              </Button>
            </>
          )
        }
      >
        {!e ? (
          <Skeleton height={200} radius={16} />
        ) : (
          <div className={s.editor}>
            {voided && (
              <Notice icon={<Ban size={18} />} tone="warning">
                Anulado por {e.voidedBy} el {formatDateTime(e.voidedAt)}. Motivo: {e.voidReason}
              </Notice>
            )}
            <StudioFacts
              items={[
                { label: 'Categoría', value: e.category?.name },
                { label: 'Cuenta de gasto', value: e.category?.account },
                { label: 'De dónde salió', value: e.source === 'cash' ? `Efectivo de la caja · turno ${e.session?.number ?? ''}` : `${e.method?.name ?? 'Otra cuenta'}${e.reference ? ` · ref. ${e.reference}` : ''}` },
                { label: 'A quién se le pagó', value: e.payee },
                { label: 'Sucursal', value: e.branch?.name },
                { label: 'Registró', value: e.createdBy ? `${e.createdBy} · ${formatDateTime(e.createdAt)}` : null },
              ]}
            />
            <StudioSection icon={<FileText size={18} />} title="Soporte" text="Foto o PDF de la factura o el recibo (máximo 5 MB).">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {e.hasAttachment ? (
                  <Button variant="secondary" size="sm" iconLeft={<Eye />} onClick={view}>
                    Ver soporte
                  </Button>
                ) : (
                  <span className={s.muted}>Sin soporte adjunto.</span>
                )}
                {!voided && can({ permission: 'expenses.create' }) && (
                  <>
                    <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png" hidden onChange={upload} />
                    <Button variant={e.hasAttachment ? 'ghost' : 'secondary'} size="sm" iconLeft={<Upload />} loading={attach.isPending} onClick={() => fileRef.current?.click()}>
                      {e.hasAttachment ? 'Reemplazar' : 'Adjuntar soporte'}
                    </Button>
                  </>
                )}
              </div>
            </StudioSection>
          </div>
        )}
      </StudioDialog>
      {printing && e && <ExpenseTicket e={e} onDone={stopPrint} />}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`¿Anular ${e?.number}?`}
        description={e?.source === 'cash' ? 'El efectivo vuelve a la caja del turno y se reversa el asiento. El número queda anulado y no se reutiliza.' : 'Se reversa el asiento del gasto. El número queda anulado y no se reutiliza.'}
        confirmLabel="Anular gasto"
        requireReason
        loading={voidExpense.isPending}
        onConfirm={async (reason) => {
          try {
            await voidExpense.mutateAsync({ uuid: e.uuid, idempotencyKey: voidKey, reason })
            setConfirm(false)
          } catch {
            // El aviso del error ya lo muestra la mutación
          }
        }}
      />
    </>
  )
}
