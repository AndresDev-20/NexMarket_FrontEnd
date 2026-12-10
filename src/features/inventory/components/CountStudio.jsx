import { useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Ban, Check, CheckCheck, ClipboardCheck, EyeOff, Flag } from 'lucide-react'
import { Badge, Button, ConfirmDialog, Input, ProgressBar, Skeleton, StudioDialog, StudioPreview, StudioSpacer, StudioTiles } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDateTime, formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { useCount, useInventoryActions } from '../api/inventory.api'
import { Segmented } from './InvUi'
import { ProductPicker } from './ProductPicker'
import { COUNT_STATUS, num, qty } from '../labels'
import s from '../pages/inventory.module.css'

/** Una línea de conteo: escribe lo contado; se guarda al salir del campo o con Enter. */
function CountLine({ line, editable, hidden, onSave, flash, inputRef }) {
  const [value, setValue] = useState(line.countedQty === null ? '' : String(num(line.countedQty)))
  const [saving, setSaving] = useState(false)
  const done = line.countedQty !== null
  const commit = async () => {
    const next = value.trim() === '' ? null : value.trim().replace(',', '.')
    const prev = line.countedQty === null ? null : String(num(line.countedQty))
    if (next === prev || (next !== null && Number.isNaN(Number(next)))) return
    setSaving(true)
    try {
      await onSave(line.product.uuid, next)
    } finally {
      setSaving(false)
    }
  }
  const diff = !hidden && done && line.frozenQty !== null ? num(line.countedQty) - num(line.frozenQty) : null
  return (
    <motion.div layout className={cn(s.countLine, done && s['countLine--done'], flash && s['countLine--flash'])}>
      <span className={s.line__name}>
        <strong>{line.product.name}</strong>
        <small>
          {line.product.sku}
          {!hidden && line.frozenQty !== null && ` · sistema ${qty(line.frozenQty)}`}
          {line.countedBy && ` · contó ${line.countedBy}`}
        </small>
      </span>
      {diff !== null ? (
        <span className={cn('nx-num', diff > 0 ? s['diff--pos'] : diff < 0 ? s['diff--neg'] : s.muted)}>{diff === 0 ? 'Cuadra' : `${diff > 0 ? '+' : ''}${qty(diff)}`}</span>
      ) : (
        <span>{done ? <Check size={16} className={s.in} /> : null}</span>
      )}
      {editable ? (
        <Input
          ref={inputRef}
          aria-label={`Contado de ${line.product.name}`}
          className={s.line__qty}
          inputClassName="nx-num"
          inputMode="decimal"
          placeholder="—"
          value={value}
          disabled={saving}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      ) : (
        <strong className="nx-num">{done ? `${qty(line.countedQty)} ${line.product.unit.toLowerCase()}` : 'Sin contar'}</strong>
      )}
    </motion.div>
  )
}

/** Espacio de trabajo de una toma física: contar (escaneando), terminar, revisar y aprobar. */
export function CountStudio({ uuid, onClose }) {
  const { can } = useAuth()
  const q = useCount(uuid)
  const { recordCount, closeCount, approveCount, cancelCount } = useInventoryActions()
  const [filter, setFilter] = useState('pending')
  const [flash, setFlash] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [key] = useState(() => crypto.randomUUID())
  const refs = useRef(new Map())
  const c = q.data
  const st = c ? COUNT_STATUS[c.status] : null
  const editable = c?.status === 'counting' && can({ permission: 'inventory.count' })
  const canApprove = can({ permission: 'inventory.adjust_approve' })

  const lines = useMemo(() => {
    if (!c) return []
    if (filter === 'pending') return c.lines.filter((l) => l.countedQty === null)
    if (filter === 'counted') return c.lines.filter((l) => l.countedQty !== null)
    if (filter === 'diff') return c.lines.filter((l) => (l.difference !== null ? num(l.difference) !== 0 : l.countedQty !== null && l.frozenQty !== null && num(l.countedQty) !== num(l.frozenQty)))
    return c.lines
  }, [c, filter])

  const save = (productId, countedQty) => recordCount.mutateAsync({ uuid, lines: [{ productId, countedQty }] })
  // Escanear un producto lleva al campo de su línea (si estaba en «Pendientes» y ya se contó, se muestra en «Todos»)
  const onScan = (p) => {
    const line = c.lines.find((l) => l.product.uuid === p.uuid)
    if (!line) return setFlash('missing')
    setFilter('all')
    setFlash(p.uuid)
    setTimeout(() => refs.current.get(p.uuid)?.focus(), 60)
    setTimeout(() => setFlash(null), 700)
    return undefined
  }
  const run = async (fn) => {
    try {
      await fn()
    } catch {
      // el aviso lo muestra la mutación
    }
    setConfirm(null)
  }

  const diffs = c?.lines.filter((l) => l.difference !== null && num(l.difference) !== 0) ?? []
  return (
    <>
      <StudioDialog
        open={Boolean(uuid)}
        onOpenChange={(o) => !o && onClose()}
        kicker="Toma física"
        kickerIcon={<ClipboardCheck size={16} />}
        preview={
          c && (
            <StudioPreview
              media={<ClipboardCheck size={28} />}
              mediaStyle={{ background: 'var(--nx-grad-brand)', color: '#fff' }}
              title={c.number}
              subtitle={`${c.branch.name} · congelada ${formatDateTime(c.frozenAt)}`}
              highlight={{ label: 'Avance', value: `${c.progress.counted} de ${c.progress.total}`, badge: st.label, tone: c.status === 'approved' ? 'good' : 'low' }}
              chips={[...(c.blind ? [{ key: 'blind', icon: <EyeOff size={12} />, label: 'Conteo ciego' }] : []), ...(c.status === 'approved' ? [{ key: 'diff', accent: true, label: `Diferencia ${formatMoney(c.totalDifferenceCost)}` }] : [])]}
            />
          )
        }
        step="ver"
        eyebrow={c?.number}
        title={c ? { counting: 'Contando', review: 'Revisión del conteo', approved: 'Toma aprobada', canceled: 'Toma anulada' }[c.status] : 'Toma física'}
        description={c ? { counting: 'Escanea o busca cada producto y escribe cuántos hay. Se guarda solo al salir del campo.', review: 'Revisa las diferencias y apruébalas para ajustar las existencias.', approved: 'Las diferencias se aplicaron como ajustes de toma física.', canceled: c.notes }[c.status] : null}
        loading={!c}
        asideNote="La diferencia se calcula contra la existencia al aprobar: lo vendido mientras cuentas no se ve como faltante."
        footer={
          c && (
            <>
              {['counting', 'review'].includes(c.status) && canApprove && (
                <Button variant="ghost" iconLeft={<Ban />} onClick={() => setConfirm('cancel')}>
                  Anular
                </Button>
              )}
              <StudioSpacer />
              {c.status === 'counting' && can({ permission: 'inventory.count' }) && (
                <Button iconLeft={<Flag />} onClick={() => setConfirm('close')}>
                  Terminar conteo
                </Button>
              )}
              {c.status === 'review' && canApprove && (
                <Button iconLeft={<CheckCheck />} onClick={() => setConfirm('approve')}>
                  Aprobar y ajustar
                </Button>
              )}
              {['approved', 'canceled'].includes(c.status) && (
                <Button variant="secondary" onClick={onClose}>
                  Cerrar
                </Button>
              )}
            </>
          )
        }
      >
        {!c ? (
          <Skeleton height={300} radius={16} />
        ) : (
          <div className={s.stack}>
            <div className={s.progressCount}>
              <Badge tone={st.tone} dot>
                {st.label}
              </Badge>
              <div>
                <ProgressBar label="Avance del conteo" labelHidden value={c.progress.total ? (c.progress.counted / c.progress.total) * 100 : 0} />
              </div>
              <strong className="nx-num">
                {c.progress.counted}/{c.progress.total}
              </strong>
            </div>
            {c.status === 'approved' && (
              <StudioTiles
                items={[
                  { key: 'diff', label: 'Diferencia total', value: formatMoney(c.totalDifferenceCost), tone: num(c.totalDifferenceCost) < 0 ? 'loss' : 'good' },
                  { key: 'lines', label: 'Referencias ajustadas', value: String(diffs.length) },
                  { key: 'by', label: 'Aprobó', value: c.approvedBy ?? '—' },
                ]}
              />
            )}
            {c.systemHidden && <Notice icon={<EyeOff size={16} />}>Conteo ciego: cuenta lo que ves en el estante, sin mirar lo que dice el sistema.</Notice>}
            {c.status === 'review' && <Notice icon={<Flag size={16} />}>Las referencias sin contar no se ajustan. La diferencia final se calcula al aprobar con la existencia de ese momento.</Notice>}
            {editable && <ProductPicker onPick={onScan} placeholder="Escanea o busca el producto que vas a contar…" autoFocus />}
            {flash === 'missing' && <p className={s.out}>Ese producto no está en esta toma.</p>}
            <Segmented
              options={[
                { value: 'pending', label: 'Pendientes', count: c.progress.pending || undefined },
                { value: 'counted', label: 'Contados' },
                ...(c.systemHidden ? [] : [{ value: 'diff', label: 'Con diferencia' }]),
                { value: 'all', label: 'Todos' },
              ]}
              value={filter}
              onChange={setFilter}
              layoutId="count-filter"
              label="Mostrar"
            />
            <div className={s.lines}>
              <AnimatePresence initial={false}>
                {lines.slice(0, 300).map((l) => (
                  <CountLine
                    key={`${l.product.uuid}-${l.countedQty}`}
                    line={l}
                    editable={editable}
                    hidden={c.systemHidden}
                    flash={flash === l.product.uuid}
                    onSave={save}
                    inputRef={(el) => (el ? refs.current.set(l.product.uuid, el) : refs.current.delete(l.product.uuid))}
                  />
                ))}
              </AnimatePresence>
              {lines.length === 0 && <p className={s.muted}>{filter === 'pending' ? '¡Todo contado! Ya puedes terminar el conteo.' : 'Nada para mostrar.'}</p>}
              {lines.length > 300 && <p className={s.muted}>Mostrando 300 de {lines.length}. Usa el buscador para ir a un producto.</p>}
            </div>
          </div>
        )}
      </StudioDialog>
      <ConfirmDialog
        open={confirm === 'close'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="¿Terminar el conteo?"
        description={c?.progress.pending ? `Quedan ${c.progress.pending} referencias sin contar: no se ajustarán.` : 'Pasa a revisión para que un supervisor apruebe las diferencias.'}
        confirmLabel="Terminar conteo"
        tone="primary"
        loading={closeCount.isPending}
        onConfirm={() => run(() => closeCount.mutateAsync({ uuid }))}
      />
      <ConfirmDialog
        open={confirm === 'approve'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`¿Aprobar ${c?.number}?`}
        description="Se ajustan las existencias de lo contado con la diferencia contra el sistema en este momento. No se puede deshacer."
        confirmLabel="Aprobar y ajustar"
        tone="primary"
        loading={approveCount.isPending}
        onConfirm={() => run(() => approveCount.mutateAsync({ uuid, idempotencyKey: key }))}
      />
      <ConfirmDialog
        open={confirm === 'cancel'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`¿Anular ${c?.number}?`}
        description="No se ajusta nada y se libera la sucursal para iniciar otra toma."
        confirmLabel="Anular toma"
        requireReason
        loading={cancelCount.isPending}
        onConfirm={(reason) => run(() => cancelCount.mutateAsync({ uuid, reason }))}
      />
    </>
  )
}
