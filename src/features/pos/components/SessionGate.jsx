import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { AlarmClock, ArrowLeft, Calculator, Clock3, Hand, Loader2, LockKeyhole, LockOpen, RotateCcw, ShieldAlert, Zap } from 'lucide-react'
import { Button } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useCashActions, useCashSession } from '../../cash/api/cash.api'
import { CloseStudio } from '../../cash/components/CloseStudio'
import { OpenStudio } from '../../cash/components/OpenStudio'
import { hour12 } from '../../cash/labels'
import s from '../pos.module.css'

const enter = { initial: { opacity: 0, y: 14, scale: 0.98 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { type: 'spring', stiffness: 260, damping: 24 } }

/** Cierre con arqueo sin salir del POS (hora de cierre de la caja automática o turno de otro día). */
function CloseFromPos({ uuid, onClose }) {
  const session = useCashSession(uuid).data
  if (!session) return null
  return <CloseStudio session={session} onClose={onClose} />
}

/** Estado de una caja para el cajero: qué puede hacer y con qué texto. */
function registerAction(r) {
  if (r.busy) return { kind: 'busy', label: 'En uso', hint: 'Otro cajero tiene el turno abierto.' }
  if (r.openMode !== 'auto') return { kind: 'count', label: 'Abrir contando la base', hint: `Base sugerida ${formatMoney(r.defaultFloat)}` }
  if (r.canStart && !r.reopen) return { kind: 'start', label: 'Abrir caja', hint: `Base ${formatMoney(r.defaultFloat)} · cierra ${hour12(r.schedule.closesAt)}` }
  if (r.canStart && r.reopen) return { kind: 'reopen', label: 'Reabrir caja', hint: `Fuera de horario · base ${formatMoney(r.defaultFloat)}` }
  return {
    kind: 'closed',
    label: r.schedule.beforeOpen ? `Abre a las ${hour12(r.schedule.opensAt)}` : 'Cerrada por hoy',
    hint: r.schedule.beforeOpen ? `Horario ${hour12(r.schedule.opensAt)} – ${hour12(r.schedule.closesAt)}` : `Cerró a las ${hour12(r.schedule.closesAt)} · abre mañana ${hour12(r.schedule.opensAt)}`,
  }
}

/**
 * Puerta del POS (cajas automáticas, decisión del usuario 10/12/2026):
 * - sin turno: abre la caja automática sola si es la única disponible; si no, deja elegir (automática con un clic,
 *   manual contando la base, reabrir si la caja lo permite) sin ir a Cajas;
 * - a la hora de cierre o con un turno de otro día: bloquea la venta y lleva directo al arqueo (BR-CAJ-007).
 */
export function SessionGate({ cat }) {
  // El cierre queda montado aunque el turno ya no esté abierto, para ver el resultado del arqueo
  const [closing, setClosing] = useState(null)
  return (
    <>
      <GateContent cat={cat} onCloseShift={setClosing} paused={Boolean(closing)} />
      {closing && <CloseFromPos key={closing} uuid={closing} onClose={() => setClosing(null)} />}
    </>
  )
}

function GateContent({ cat, onCloseShift, paused }) {
  const navigate = useNavigate()
  const { start } = useCashActions()
  const [counting, setCounting] = useState(null)
  const [error, setError] = useState(null)
  const [key] = useState(() => crypto.randomUUID())
  const auto = useRef(false)
  const session = cat.session
  const registers = cat.registers ?? []
  const startable = registers.filter((r) => r.canStart && !r.reopen)
  // Una sola caja automática lista y nada más que elegir: se abre sola (la misma clave evita doble apertura)
  const autoOpen = !paused && !session && cat.canOpenCash && startable.length === 1 && registers.filter((r) => !r.busy).length === 1

  const doStart = async (r, k = crypto.randomUUID()) => {
    setError(null)
    try {
      await start.mutateAsync({ idempotencyKey: k, registerId: r.uuid })
    } catch (err) {
      setError(toApiError(err).message)
    }
  }

  useEffect(() => {
    if (!autoOpen || auto.current) return
    auto.current = true
    doStart(startable[0], key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen])

  // ---------- Hora de cierre o turno de otro día: solo queda el arqueo
  if (session) {
    const stale = session.stale
    return (
      <div className={s.gate}>
        <motion.div className={cn(s.gate__card, s['gate__card--closing'])} {...enter}>
          <span className={cn(s.gate__icon, s['gate__icon--closing'])}>{stale ? <Clock3 size={30} /> : <AlarmClock size={30} />}</span>
          <h1>{stale ? 'Tu turno es de otro día' : 'Hora de cierre'}</h1>
          <p>
            {stale
              ? `El turno ${session.number} quedó abierto desde ${session.businessDate}. Ciérralo con el arqueo para seguir.`
              : `La ${session.register?.name ?? 'caja'} cierra a las ${hour12(session.register?.schedule?.closesAt)}. Cuenta el efectivo para cerrar el turno ${session.number}.`}
          </p>
          <div className={s.gate__actions}>
            <Button variant="secondary" iconLeft={<ArrowLeft />} onClick={() => navigate('/')}>
              Volver al inicio
            </Button>
            <Button iconLeft={<Calculator />} onClick={() => onCloseShift(session.uuid)}>
              Hacer el arqueo y cerrar
            </Button>
          </div>
          {!stale && session.register?.schedule?.allowReopen && <small className={s.gate__note}>Después del cierre podrás reabrir la caja si llega otro cliente.</small>}
        </motion.div>
      </div>
    )
  }

  // ---------- Abriendo sola
  if (autoOpen && (start.isPending || !error)) {
    const r = startable[0]
    return (
      <div className={s.gate}>
        <motion.div className={s.gate__card} {...enter}>
          <span className={cn(s.gate__icon, s['gate__icon--pulse'])}>
            <Zap size={30} />
          </span>
          <h1>Abriendo {r.name}</h1>
          <p>
            Con la base de <strong className="nx-num">{formatMoney(r.defaultFloat)}</strong>. En un momento puedes vender.
          </p>
          <Loader2 className={s.gate__spin} size={22} aria-label="Abriendo" />
        </motion.div>
      </div>
    )
  }

  // ---------- Elegir caja
  return (
    <div className={s.gate}>
      <motion.div className={cn(s.gate__card, s['gate__card--wide'])} {...enter}>
        <span className={s.gate__icon}>
          <LockOpen size={30} />
        </span>
        <h1>Abre la caja para vender</h1>
        <p>{cat.canOpenCash ? 'Elige la caja donde vas a trabajar.' : 'No tienes permiso para abrir cajas: pide a un supervisor que la abra.'}</p>
        {cat.canOpenCash && registers.length > 0 && (
          <div className={s.gate__registers}>
            {registers.map((r, i) => {
              const a = registerAction(r)
              const disabled = a.kind === 'busy' || a.kind === 'closed' || start.isPending
              const Icon = { start: Zap, reopen: RotateCcw, count: Hand, busy: LockKeyhole, closed: Clock3 }[a.kind]
              return (
                <motion.button
                  key={r.uuid}
                  type="button"
                  className={cn(s.gateReg, s[`gateReg--${a.kind}`])}
                  disabled={disabled}
                  onClick={() => (a.kind === 'count' ? setCounting(r.uuid) : doStart(r))}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.06 * i }}
                >
                  <span className={s.gateReg__icon}>
                    <Icon size={18} />
                  </span>
                  <span className={s.gateReg__body}>
                    <strong>
                      {r.code} · {r.name}
                    </strong>
                    <small>{a.hint}</small>
                  </span>
                  <span className={s.gateReg__cta}>{start.isPending && start.variables?.registerId === r.uuid ? <Loader2 className={s.gate__spin} size={16} /> : a.label}</span>
                </motion.button>
              )
            })}
          </div>
        )}
        {cat.canOpenCash && registers.length === 0 && <p className={s.gate__note}>No hay cajas activas en tus sucursales. Créalas en Configuración › Cajas.</p>}
        {error && (
          <p className={s.gate__error} role="alert">
            <ShieldAlert size={15} /> {error}
          </p>
        )}
        <div className={s.gate__actions}>
          <Button variant="secondary" iconLeft={<ArrowLeft />} onClick={() => navigate('/')}>
            Volver al inicio
          </Button>
        </div>
      </motion.div>
      <OpenStudio key={counting ?? 'none'} open={Boolean(counting)} registerId={counting ?? undefined} onOpenChange={(o) => !o && setCounting(null)} />
    </div>
  )
}
