import { ArrowDownLeft, ArrowUpRight, Calculator, EyeOff, FilePlus2, LockKeyhole, Monitor, Printer, Receipt, Scale, ShieldCheck } from 'lucide-react'
import { Badge, Button, Skeleton, StudioDialog, StudioFacts, StudioPreview, StudioSection, StudioSpacer, StudioTiles } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDateTime, formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { useCashSession } from '../api/cash.api'
import { ADJ_STATUS, num } from '../labels'
import s from './cash.module.css'
import { HistoryButton } from '../../audit/components/HistoryButton'
import { PdfButton } from '../../documents/components/PdfButton'

/** Ficha del turno: cifras, movimientos, arqueos y ajustes; desde aquí se opera (si está abierto) o se imprime/ajusta (si está cerrado). */
export function SessionDialog({ uuid, onClose, onMovement, onCount, onClose_: onCloseShift, onAdjust, onPrint, onExpense }) {
  const { can } = useAuth()
  const q = useCashSession(uuid)
  const x = q.data
  const isOpen = x?.status === 'open'
  const sum = (types) => (x?.movements ?? []).filter((m) => types.includes(m.type) && !m.method).reduce((a, m) => a + num(m.amount), 0)
  const operate = x && (x.mine || can({ permission: 'cash.manage_all' })) && can({ permission: 'cash.operate' })
  const diff = num(x?.difference)

  return (
    <StudioDialog
      open={Boolean(uuid)}
      onOpenChange={(v) => !v && onClose()}
      kicker="Turno de caja"
      kickerIcon={<Monitor size={16} />}
      preview={
        x && (
          <StudioPreview
            media={<Monitor size={28} />}
            mediaStyle={{ background: isOpen ? (x.overdue ? 'linear-gradient(135deg,#b45309,#fbbf24)' : 'linear-gradient(135deg,#15803d,#4ade80)') : 'linear-gradient(135deg,#334155,#94a3b8)', color: '#fff' }}
            title={x.number}
            subtitle={`${x.register.code} · ${x.register.name}`}
            highlight={
              isOpen
                ? { label: 'Efectivo esperado', value: x.canSeeExpected ? formatMoney(x.expectedCash) : 'Oculto', badge: x.overdue ? 'Fuera de horario' : 'Abierto', tone: x.overdue ? 'low' : 'good' }
                : { label: 'Diferencia', value: formatMoney(x.difference), badge: diff === 0 ? 'Cuadró' : diff > 0 ? 'Sobrante' : 'Faltante', tone: diff === 0 ? 'good' : diff > 0 ? 'info' : 'loss' }
            }
            chips={[{ key: 'c', label: x.cashier.name }, { key: 'b', label: x.branch?.name }]}
          />
        )
      }
      step="ver"
      eyebrow={x?.number}
      title={x ? `${x.register.name} · ${x.cashier.name}` : 'Turno'}
      description={x ? `Abierto ${formatDateTime(x.openedAt)}${x.closedAt ? ` · cerrado ${formatDateTime(x.closedAt)}` : ''}` : null}
      loading={!x}
      asideNote={isOpen && !x?.canSeeExpected ? 'Arqueo ciego: lo esperado se ve al cerrar.' : 'Todo movimiento queda con su asiento y en la auditoría.'}
      footer={
        x && (
          <>
            {isOpen && operate && (
              <>
                <Button variant="secondary" iconLeft={<ArrowDownLeft />} onClick={() => onMovement(x, 'income')}>
                  Ingreso
                </Button>
                <Button variant="secondary" iconLeft={<ArrowUpRight />} onClick={() => onMovement(x, 'withdrawal')}>
                  Retiro
                </Button>
                {x.mine && can({ permission: 'expenses.create' }) && (
                  <Button variant="secondary" iconLeft={<Receipt />} onClick={() => onExpense(x)}>
                    Gasto
                  </Button>
                )}
                <Button variant="ghost" iconLeft={<Calculator />} onClick={() => onCount(x)}>
                  Arqueo
                </Button>
              </>
            )}
            {!isOpen && (
              <>
                <Button variant="secondary" iconLeft={<Printer />} onClick={() => onPrint(x)}>
                  Imprimir cierre
                </Button>
                <PdfButton type="cash" uuid={x.uuid} />
                {operate && (
                  <Button variant="ghost" iconLeft={<FilePlus2 />} onClick={() => onAdjust(x)}>
                    Solicitar ajuste
                  </Button>
                )}
              </>
            )}
            <HistoryButton entityType="cash_session" entityId={x.uuid} label={x.number} onBeforeNavigate={onClose} />
            <StudioSpacer />
            {isOpen && operate ? (
              <Button iconLeft={<LockKeyhole />} onClick={() => onCloseShift(x)}>
                Cerrar turno
              </Button>
            ) : (
              <Button variant="secondary" onClick={onClose}>
                Cerrar ventana
              </Button>
            )}
          </>
        )
      }
    >
      {!x ? (
        <Skeleton height={260} radius={16} />
      ) : (
        <div className={s.stack}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Badge tone={isOpen ? 'success' : 'neutral'} dot>
              {isOpen ? 'Abierto' : 'Cerrado'}
            </Badge>
            {x.overdue && <Badge tone="warning">Abierto fuera de horario</Badge>}
            {x.needsReview && <Badge tone="danger">Para revisión</Badge>}
          </div>
          {x.overdue && <Notice icon={<Scale size={16} />}>Este turno sigue abierto después de la hora de cierre. Ciérralo con arqueo antes de seguir vendiendo.</Notice>}
          <StudioTiles
            items={[
              { key: 'base', label: 'Base', value: formatMoney(x.openingFloat) },
              { key: 'in', label: 'Ingresos', value: formatMoney(sum(['income', 'manual_in'])) },
              { key: 'out', label: 'Retiros y gastos', value: formatMoney(sum(['withdrawal', 'manual_out', 'expense']) - sum(['expense_void'])) },
              isOpen
                ? { key: 'exp', label: 'Esperado', value: x.canSeeExpected ? formatMoney(x.expectedCash) : 'Oculto', icon: x.canSeeExpected ? null : <EyeOff size={14} /> }
                : { key: 'diff', label: 'Diferencia', value: formatMoney(x.difference), tone: diff === 0 ? 'good' : diff < 0 ? 'loss' : 'low' },
            ]}
          />
          {!isOpen && (
            <StudioFacts
              items={[
                { label: 'Esperado', value: formatMoney(x.expectedCash) },
                { label: 'Contado', value: formatMoney(x.countedCash) },
                { label: 'Dejado en caja', value: num(x.leftFloat) ? formatMoney(x.leftFloat) : null },
                { label: 'Cerró', value: x.closedBy ? `${x.closedBy} · ${formatDateTime(x.closedAt)}` : null },
                { label: 'Observación', value: x.closeNotes, wide: true },
              ]}
            />
          )}
          <StudioSection icon={<ArrowDownLeft size={18} />} title="Movimientos" text="Del primero al último.">
            <ul className={s.timeline}>
              {x.movements.map((m) => (
                <li key={m.uuid} className={s.mov}>
                  <span className={cn(s.mov__icon, m.direction < 0 && s['mov__icon--out'])}>{m.direction < 0 ? <ArrowUpRight size={16} /> : <ArrowDownLeft size={16} />}</span>
                  <span className={s.mov__text}>
                    <strong>{m.label}</strong>
                    <small>
                      {formatDateTime(m.createdAt)} · {m.createdBy}
                      {m.reason && ` · ${m.reason}`}
                      {m.authorizedBy && ` · autorizó ${m.authorizedBy}`}
                      {m.method && ` · ${m.method.name}`}
                    </small>
                  </span>
                  <span className={cn('nx-num', m.direction < 0 ? s.amountOut : s.amountIn)}>
                    {m.direction < 0 ? '−' : '+'} {formatMoney(m.amount)}
                  </span>
                </li>
              ))}
              {x.movements.length === 0 && <p className={s.muted}>Sin movimientos todavía.</p>}
            </ul>
          </StudioSection>
          {x.counts.filter((c) => c.kind !== 'opening').length > 0 && (
            <StudioSection icon={<Calculator size={18} />} title="Arqueos">
              <ul className={s.timeline}>
                {x.counts
                  .filter((c) => c.kind !== 'opening')
                  .map((c) => (
                    <li key={c.uuid} className={s.mov}>
                      <span className={s.mov__icon}>
                        <Calculator size={16} />
                      </span>
                      <span className={s.mov__text}>
                        <strong>{c.kind === 'closing' ? 'Arqueo de cierre' : 'Arqueo parcial'}</strong>
                        <small>
                          {formatDateTime(c.createdAt)} · {c.countedBy}
                          {c.notes && ` · ${c.notes}`}
                        </small>
                      </span>
                      <span className="nx-num" style={{ textAlign: 'right' }}>
                        <strong>{formatMoney(c.total)}</strong>
                        {c.difference !== null && (
                          <small className={num(c.difference) < 0 ? s.amountOut : s.amountIn} style={{ display: 'block', fontSize: 12 }}>
                            {num(c.difference) === 0 ? 'Cuadró' : `${num(c.difference) > 0 ? '+' : '−'} ${formatMoney(Math.abs(num(c.difference)))}`}
                          </small>
                        )}
                      </span>
                    </li>
                  ))}
              </ul>
            </StudioSection>
          )}
          {x.adjustments.length > 0 && (
            <StudioSection icon={<ShieldCheck size={18} />} title="Ajustes sobre el cierre">
              <ul className={s.timeline}>
                {x.adjustments.map((a) => (
                  <li key={a.uuid} className={s.mov}>
                    <span className={cn(s.mov__icon, num(a.amount) < 0 && s['mov__icon--out'])}>
                      <ShieldCheck size={16} />
                    </span>
                    <span className={s.mov__text}>
                      <strong>{a.reason}</strong>
                      <small>
                        Pidió {a.requestedBy}
                        {a.decidedBy && ` · ${a.status === 'approved' ? 'aprobó' : 'rechazó'} ${a.decidedBy}`}
                        {a.decisionNotes && ` · ${a.decisionNotes}`}
                      </small>
                    </span>
                    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                      <strong className={cn('nx-num', num(a.amount) < 0 ? s.amountOut : s.amountIn)}>{formatMoney(a.amount)}</strong>
                      <Badge size="sm" tone={ADJ_STATUS[a.status].tone}>
                        {ADJ_STATUS[a.status].label}
                      </Badge>
                    </span>
                  </li>
                ))}
              </ul>
            </StudioSection>
          )}
        </div>
      )}
    </StudioDialog>
  )
}
