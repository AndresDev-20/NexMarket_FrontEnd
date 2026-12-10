import { useMemo, useState } from 'react'
import { Check, NotebookPen, Plus, Trash2 } from 'lucide-react'
import { Button, Combobox, Input, MoneyInput, Select, StudioDialog, StudioPreview, StudioSection, StudioSpacer } from '../../../design-system'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { today } from '../../expenses/labels'
import { useAccountingActions, useChart, useThirdParties } from '../api/accounting.api'
import { CONTROLLED, THIRD_TYPES, money } from '../labels'
import s from './accounting.module.css'

const emptyLine = () => ({ id: crypto.randomUUID(), accountId: '', debit: '', credit: '', description: '' })
const n = (v) => Number(v || 0)
const cents = (v) => Math.round(n(v) * 100)

/**
 * Nota de contabilidad (BR-CON-005): fecha, motivo, tercero y líneas que cuadran. Solo auxiliares activos que no
 * lleva su propio módulo (BR-CON-006). El servidor valida todo otra vez.
 */
export function NoteStudio({ open, onClose, onDone }) {
  const { branches } = useAuth()
  const { createNote } = useAccountingActions()
  const chart = useChart({})
  const parties = useThirdParties(open)
  const [key] = useState(() => crypto.randomUUID())
  const [date, setDate] = useState(today())
  const [branch, setBranch] = useState('none')
  const [description, setDescription] = useState('')
  const [party, setParty] = useState('company:')
  const [lines, setLines] = useState(() => [emptyLine(), emptyLine()])
  const [error, setError] = useState(null)

  const accountOptions = useMemo(
    () => (chart.data?.accounts ?? []).filter((a) => a.postable && a.isActive && !CONTROLLED.includes(a.systemKey)).map((a) => ({ value: a.uuid, label: `${a.code} · ${a.name}` })),
    [chart.data]
  )
  const partyOptions = [{ value: 'company:', label: 'La empresa (notas internas)' }, ...(parties.data ?? []).map((p) => ({ value: `${p.type}:${p.uuid}`, label: `${p.name}${p.doc ? ` · ${p.doc}` : ''} (${THIRD_TYPES[p.type]})` }))]

  const debit = lines.reduce((a, l) => a + cents(l.debit), 0) / 100
  const credit = lines.reduce((a, l) => a + cents(l.credit), 0) / 100
  const diff = Math.round((debit - credit) * 100) / 100
  const filled = lines.filter((l) => l.accountId && (n(l.debit) > 0) !== (n(l.credit) > 0))
  const problem =
    description.trim().length < 5
      ? 'Escribe el motivo de la nota (mínimo 5 caracteres).'
      : filled.length < 2
        ? 'La nota necesita al menos dos líneas con cuenta y un valor en débito o en crédito.'
        : filled.length !== lines.filter((l) => l.accountId || n(l.debit) || n(l.credit)).length
          ? 'Cada línea necesita su cuenta y un valor solo en débito o solo en crédito.'
          : diff !== 0
            ? `La nota no cuadra: falta ${money(Math.abs(diff))} en ${diff > 0 ? 'créditos' : 'débitos'}.`
            : null

  const patch = (id, change) => setLines((cur) => cur.map((l) => (l.id === id ? { ...l, ...change } : l)))
  const submit = async () => {
    if (problem) return setError(problem)
    const [type, uuid] = party.split(':')
    try {
      const note = await createNote.mutateAsync({
        idempotencyKey: key,
        date,
        branchId: branch === 'none' ? null : branch,
        description: description.trim(),
        thirdParty: type === 'company' ? { type } : { type, id: uuid },
        lines: filled.map((l) => ({ accountId: l.accountId, debit: l.debit || '0', credit: l.credit || '0', description: l.description.trim() || null })),
      })
      onDone?.(note)
      onClose()
    } catch (err) {
      setError(toApiError(err).message)
    }
    return undefined
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      kicker="Nueva nota de contabilidad"
      kickerIcon={<NotebookPen size={16} />}
      preview={
        <StudioPreview
          media={<NotebookPen size={28} />}
          mediaStyle={{ background: 'linear-gradient(135deg,#0b3fd9,#7c3aed)', color: '#fff' }}
          title={description.trim()}
          placeholder="Motivo de la nota"
          subtitle={`Fecha ${date.split('-').reverse().join('/')}`}
          highlight={{ label: diff === 0 && debit > 0 ? 'Cuadra' : 'Diferencia', value: diff === 0 ? money(debit) : money(Math.abs(diff)), tone: diff === 0 && debit > 0 ? 'good' : 'loss' }}
          chips={[{ key: 'l', label: `${filled.length} líneas` }]}
        />
      }
      step="note"
      title="Registrar nota de contabilidad"
      description="Ajustes y reclasificaciones del contador. No se edita después: si hay un error, se anula con un asiento de reverso."
      asideNote="La nota queda numerada (NC-) y registrada en la auditoría."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={createNote.isPending}>
            Cancelar
          </Button>
          <StudioSpacer />
          <Button iconLeft={<Check />} onClick={submit} loading={createNote.isPending} disabled={Boolean(problem)}>
            Registrar nota
          </Button>
        </>
      }
    >
      <div className={s.stack}>
        <StudioSection title="Datos de la nota">
          <div className={s.formGrid}>
            <Input label="Fecha" type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} />
            <Select label="Sucursal" value={branch} onValueChange={setBranch} options={[{ value: 'none', label: 'Toda la empresa' }, ...branches.map((b) => ({ value: b.uuid, label: b.name }))]} />
          </div>
          <Input label="Motivo" placeholder="Ej.: Comisión bancaria de noviembre" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
          <Combobox label="Tercero" searchPlaceholder="Nombre o documento…" options={partyOptions} value={party} onValueChange={setParty} />
        </StudioSection>

        <StudioSection
          title="Líneas"
          text="Cada línea va solo al débito o solo al crédito. Caja de turnos, clientes, proveedores e inventario no aparecen: se corrigen desde su módulo."
          actions={
            <Button size="sm" variant="secondary" iconLeft={<Plus />} onClick={() => setLines((cur) => [...cur, emptyLine()])} disabled={lines.length >= 50}>
              Línea
            </Button>
          }
        >
          <div className={s.noteLines}>
            {lines.map((l, i) => (
              <div key={l.id} className={s.noteLine}>
                <Combobox label={`Cuenta ${i + 1}`} placeholder="Elige un auxiliar" searchPlaceholder="Código o nombre…" options={accountOptions} value={l.accountId} onValueChange={(v) => patch(l.id, { accountId: v })} />
                <MoneyInput label="Débito" decimals={2} value={l.debit} onValueChange={(v) => patch(l.id, { debit: v, ...(n(v) > 0 && { credit: '' }) })} />
                <MoneyInput label="Crédito" decimals={2} value={l.credit} onValueChange={(v) => patch(l.id, { credit: v, ...(n(v) > 0 && { debit: '' }) })} />
                <button type="button" className={s.iconBtn} onClick={() => setLines((cur) => cur.filter((x) => x.id !== l.id))} disabled={lines.length <= 2} aria-label={`Quitar línea ${i + 1}`}>
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
          <div className={s.noteSum}>
            <span>
              <small>Débitos</small>
              <strong>{money(debit)}</strong>
            </span>
            <span>
              <small>Créditos</small>
              <strong>{money(credit)}</strong>
            </span>
            <span>
              <small>Diferencia</small>
              <strong style={{ color: diff !== 0 ? 'var(--nx-danger)' : debit > 0 ? 'var(--nx-success)' : 'var(--nx-text-muted)' }}>{diff !== 0 ? money(Math.abs(diff)) : debit > 0 ? 'Cuadra ✓' : '—'}</strong>
            </span>
          </div>
        </StudioSection>
        {(error || problem) && <Notice tone={error ? 'danger' : 'warning'}>{error ?? problem}</Notice>}
      </div>
    </StudioDialog>
  )
}
