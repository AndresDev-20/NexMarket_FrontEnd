import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Calculator, CreditCard, LockKeyhole, NotebookPen, PartyPopper, Printer } from 'lucide-react'
import { Button, Input, MoneyInput, StudioDialog, StudioPreview, StudioSpacer } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDateTime, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useCashActions, useCashCatalog, toLines } from '../api/cash.api'
import { countTotal, num } from '../labels'
import { DenominationCounter } from './DenominationCounter'
import { DocTicket, TicketBox, TicketMeta, TicketNote, TicketRow, TicketSection, TicketSign, TicketTotal } from '../../documents/components/Ticket'
import s from './cash.module.css'

/** Informe del cierre en tirilla con la plantilla de la empresa (impresión del navegador). */
export function CloseReport({ report, onDone }) {
  if (!report) return null
  const diff = num(report.difference)
  return (
    <DocTicket onDone={onDone} title="Cierre de caja" number={report.number} date={report.closedAt} branch={{ name: report.branch }}>
      <TicketMeta
        rows={[
          ['Caja', report.register],
          ['Cajero', report.cashier],
          ['Abrió', formatDateTime(report.openedAt)],
          ['Cerró', formatDateTime(report.closedAt)],
          ['Cerrado por', report.closedBy],
        ]}
      />
      <TicketSection title="Movimientos de efectivo">
        <TicketRow a="Base" b={formatMoney(report.openingFloat)} />
        {Object.entries(report.movements ?? {})
          .filter(([k]) => k !== 'opening')
          .map(([k, m]) => (
            <TicketRow key={k} a={m.label} b={formatMoney(m.amount)} />
          ))}
      </TicketSection>
      <TicketTotal label="ESPERADO" value={formatMoney(report.expectedCash)} />
      <TicketBox title="Arqueo">
        <TicketRow a="Efectivo contado" b={formatMoney(report.countedCash)} strong />
        <TicketRow a={diff < 0 ? 'FALTANTE' : diff > 0 ? 'SOBRANTE' : 'Diferencia'} b={formatMoney(report.difference)} strong />
        {num(report.leftFloat) > 0 && <TicketRow a="Dejado en caja" b={formatMoney(report.leftFloat)} />}
      </TicketBox>
      {(report.lines ?? []).length > 0 && (
        <TicketSection title="Conteo por denominación">
          {report.lines.map((l, i) => (
            <TicketRow key={i} a={`${l.quantity} × ${formatMoney(l.value)}`} b={formatMoney(l.subtotal)} />
          ))}
        </TicketSection>
      )}
      {(report.methods ?? []).length > 0 && (
        <TicketSection title="Otros medios">
          {report.methods.map((m, i) => (
            <TicketRow key={i} a={m.name} b={`${formatMoney(m.declared)} (esp. ${formatMoney(m.expected)})`} />
          ))}
        </TicketSection>
      )}
      {report.notes && <TicketNote>Obs.: {report.notes}</TicketNote>}
      <TicketSign label="Firma cajero" />
      <TicketSign label="Firma supervisor" />
    </DocTicket>
  )

}

const STEPS = [
  { key: 'efectivo', label: 'Efectivo', hint: 'Contar billetes y monedas', icon: Calculator },
  { key: 'medios', label: 'Otros medios', hint: 'Vouchers y transferencias', icon: CreditCard },
  { key: 'cerrar', label: 'Cerrar', hint: 'Base y observación', icon: NotebookPen },
]

/**
 * Cierre con arqueo humano (BR-CAJ-007): se cuenta sin ver lo esperado (arqueo ciego) y, al confirmar,
 * el sistema muestra la diferencia, guarda el informe y deja el asiento. Nunca se cierra solo.
 */
export function CloseStudio({ session, onClose, onClosed }) {
  const catalog = useCashCatalog().data
  const { close } = useCashActions()
  const [step, setStep] = useState('efectivo')
  const [dir, setDir] = useState(1)
  const [counts, setCounts] = useState({})
  const [declared, setDeclared] = useState({})
  const [left, setLeft] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState(null)
  const [needNotes, setNeedNotes] = useState(false)
  const [result, setResult] = useState(null)
  const [printing, setPrinting] = useState(false)
  const [key] = useState(() => crypto.randomUUID())
  const total = countTotal(catalog?.denominations, counts)
  const methods = catalog?.methods ?? []
  const flow = methods.length ? STEPS : STEPS.filter((x) => x.key !== 'medios')
  const index = flow.findIndex((x) => x.key === step)
  const threshold = catalog ? num(catalog.differenceThreshold) : null

  const go = (to) => {
    const t = flow.findIndex((x) => x.key === to)
    if (t < 0) return
    setError(null)
    setDir(t > index ? 1 : -1)
    setStep(to)
  }
  const submit = async () => {
    if (num(left) > total) return setError('No puedes dejar en caja más de lo que contaste.')
    try {
      const done = await close.mutateAsync({
        uuid: session.uuid,
        idempotencyKey: key,
        lines: toLines(counts),
        declaredMethods: methods.filter((m) => declared[m.uuid] !== undefined && declared[m.uuid] !== '').map((m) => ({ paymentMethodId: m.uuid, amount: String(num(declared[m.uuid])) })),
        leftFloat: String(num(left)),
        notes: notes.trim() || null,
      })
      setResult(done)
      onClosed?.(done)
    } catch (err) {
      const e = toApiError(err)
      if (e.code === 'CASH_CLOSE_NOTES_REQUIRED') {
        setNeedNotes(true)
        setStep('cerrar')
      }
      setError(e.message)
    }
    return undefined
  }

  const diff = result ? num(result.difference) : 0
  const content = result ? (
    <div className={s.stack}>
      <motion.div className={cn(s.result, diff === 0 ? s['result--ok'] : diff > 0 ? s['result--over'] : s['result--short'])} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }}>
        {diff === 0 && <PartyPopper size={28} color="#15803d" />}
        <small>{diff === 0 ? '¡La caja cuadró!' : diff > 0 ? 'Sobrante' : 'Faltante'}</small>
        <strong className={cn('nx-num', diff < 0 ? s.amountOut : diff > 0 ? '' : s.amountIn)}>{formatMoney(Math.abs(diff))}</strong>
        <small className="nx-num">
          Esperado {formatMoney(result.expectedCash)} · contado {formatMoney(result.countedCash)}
        </small>
        {result.needsReview && <small className={s.amountOut}>Quedó marcado para revisión del supervisor.</small>}
      </motion.div>
      <p className={s.muted}>El informe quedó guardado y no se puede modificar. Si algo estuvo mal, se pide un ajuste desde la ficha del turno.</p>
    </div>
  ) : (
    {
      efectivo: <DenominationCounter counts={counts} onChange={setCounts} title="Efectivo contado" />,
      medios: (
        <div className={s.stack}>
          <p className={s.muted}>Suma los vouchers del datáfono y las transferencias recibidas en este turno. Si no hubo, déjalo vacío.</p>
          {methods.map((m) => (
            <div key={m.uuid} className={s.methodRow}>
              <span>
                <strong>{m.name}</strong>
              </span>
              <MoneyInput aria-label={`Total de ${m.name}`} value={declared[m.uuid] ?? ''} onValueChange={(v) => setDeclared((d) => ({ ...d, [m.uuid]: v }))} placeholder="0" />
            </div>
          ))}
        </div>
      ),
      cerrar: (
        <div className={s.stack}>
          <div className={s.grid2}>
            <MoneyInput label="¿Cuánto deja en caja para mañana?" value={left} onValueChange={setLeft} placeholder="0" hint="Informativo: se sugiere como base en la siguiente apertura." />
            {num(session?.openingFloat) > 0 && total > 0 && (
              <div style={{ alignSelf: 'center' }}>
                <Button size="sm" variant="secondary" onClick={() => setLeft(String(Math.min(num(session.openingFloat), total)))}>
                  Dejar la base ({formatMoney(Math.min(num(session.openingFloat), total))})
                </Button>
              </div>
            )}
          </div>
          <Input label={needNotes ? 'Observación (obligatoria)' : 'Observación'} placeholder={needNotes ? '¿Qué pasó con la diferencia?' : 'Opcional'} value={notes} onChange={(e) => setNotes(e.target.value)} />
          {threshold !== null && <p className={s.muted}>Si la diferencia supera {formatMoney(threshold)}, se pedirá explicarla y el cierre quedará para revisión.</p>}
          <p className={s.muted}>Al confirmar verás la diferencia. El cierre no se puede deshacer.</p>
        </div>
      ),
    }[step]
  )

  return (
    <>
      <StudioDialog
        open={Boolean(session)}
        onOpenChange={(v) => !v && onClose()}
        kicker={`Cerrar turno · ${session?.number ?? ''}`}
        kickerIcon={<LockKeyhole size={16} />}
        preview={
          <StudioPreview
            media={<LockKeyhole size={28} />}
            mediaStyle={{ background: 'linear-gradient(135deg,#0a1228,#1e6bff)', color: '#fff' }}
            title={session ? `${session.register.code} · ${session.register.name}` : null}
            subtitle={session?.cashier.name}
            highlight={result ? { label: 'Diferencia', value: formatMoney(result.difference), badge: diff === 0 ? 'Cuadró' : diff > 0 ? 'Sobrante' : 'Faltante', tone: diff === 0 ? 'good' : diff > 0 ? 'info' : 'loss' } : { label: 'Efectivo contado', value: formatMoney(total), badge: 'Arqueo ciego', tone: 'info' }}
          />
        }
        steps={result ? undefined : flow}
        step={result ? 'resultado' : step}
        onStepChange={go}
        wizard
        done={new Set(flow.slice(0, index).map((x) => x.key))}
        direction={dir}
        title={result ? 'Turno cerrado' : { efectivo: 'Cuenta todo el efectivo', medios: '¿Cuánto entró por otros medios?', cerrar: 'Último paso' }[step]}
        description={result ? `${result.number} · ${formatDateTime(result.closedAt)}` : { efectivo: 'Sin mirar lo que debería haber: el sistema compara al final.', medios: 'Vouchers y transferencias.', cerrar: 'Lo que dejas para mañana y, si hace falta, una observación.' }[step]}
        footer={
          result ? (
            <>
              <Button variant="secondary" iconLeft={<Printer />} onClick={() => setPrinting(true)}>
                Imprimir informe
              </Button>
              <StudioSpacer />
              <Button onClick={onClose}>Listo</Button>
            </>
          ) : (
            <>
              <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(flow[index - 1]?.key)} disabled={index === 0 || close.isPending}>
                Atrás
              </Button>
              <StudioSpacer />
              {index < flow.length - 1 ? (
                <Button onClick={() => go(flow[index + 1].key)} iconRight={<ArrowRight />}>
                  Siguiente
                </Button>
              ) : (
                <Button iconLeft={<LockKeyhole />} onClick={submit} loading={close.isPending}>
                  Cerrar turno
                </Button>
              )}
            </>
          )
        }
      >
        {content}
        <AnimatePresence>
          {error && !result && (
            <motion.p className={s.amountOut} role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ marginTop: 12 }}>
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </StudioDialog>
      {printing && result && <CloseReport report={result.closeReport} onDone={() => setPrinting(false)} />}
    </>
  )
}
