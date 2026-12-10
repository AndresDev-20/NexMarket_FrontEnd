import { useState } from 'react'
import { Ban, NotebookPen, RotateCcw } from 'lucide-react'
import { Button, ConfirmDialog, Skeleton, StudioDialog, StudioFacts, StudioPreview, StudioSection, StudioSpacer } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDate, formatDateTime } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { useAccountingActions, useNote } from '../api/accounting.api'
import { money, num, thirdText } from '../labels'
import { Amount, Code } from './AccUi'
import s from './accounting.module.css'

/** Líneas de un asiento (débitos arriba, créditos con sangría). */
function Lines({ lines }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className={s.lines}>
        <tbody>
          {lines.map((l, j) => (
            <tr key={j} className={num(l.credit) > 0 ? s.lines__credit : undefined}>
              <td>
                <Code code={l.code} /> {l.name}
                {(l.thirdParty || l.description) && <span className={s.sub}>{[thirdText(l.thirdParty), l.description].filter(Boolean).join(' · ')}</span>}
              </td>
              <td className={cn(s.right, s.lines__col)}>{num(l.debit) > 0 ? <Amount value={l.debit} /> : ''}</td>
              <td className={cn(s.right, s.lines__col)}>{num(l.credit) > 0 ? <Amount value={l.credit} /> : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Detalle de una nota de contabilidad con su asiento y, si se anuló, el asiento de reverso (BR-CON-005). */
export function NoteDialog({ uuid, onClose }) {
  const { can } = useAuth()
  const q = useNote(uuid)
  const { voidNote } = useAccountingActions()
  const [confirm, setConfirm] = useState(false)
  const [key, setKey] = useState(() => crypto.randomUUID())
  const n = q.data
  const voided = n?.status === 'voided'

  const doVoid = async (reason) => {
    try {
      await voidNote.mutateAsync({ uuid, idempotencyKey: key, reason })
      setConfirm(false)
    } catch {
      setKey(crypto.randomUUID())
    }
  }

  return (
    <>
      <StudioDialog
        open={Boolean(uuid)}
        onOpenChange={(v) => !v && onClose()}
        kicker="Nota de contabilidad"
        kickerIcon={<NotebookPen size={16} />}
        preview={
          n && (
            <StudioPreview
              media={<NotebookPen size={28} />}
              mediaStyle={{ background: voided ? 'linear-gradient(135deg,#4c576a,#121c38)' : 'linear-gradient(135deg,#0b3fd9,#7c3aed)', color: '#fff' }}
              title={n.number}
              subtitle={formatDate(n.date)}
              highlight={{ label: voided ? 'Nota anulada' : 'Valor', value: money(n.total), badge: voided ? 'Anulada' : 'Registrada', tone: voided ? 'neutral' : 'info' }}
              chips={[n.branch && { key: 'b', label: n.branch.name }].filter(Boolean)}
            />
          )
        }
        step="ver"
        eyebrow={n?.number}
        title={n?.description ?? 'Nota de contabilidad'}
        description={n ? `${formatDate(n.date)} · ${n.branch?.name ?? 'Toda la empresa'}` : null}
        loading={!n}
        asideNote="Las notas no se editan: si hay un error se anulan con un asiento de reverso y se registra una nueva."
        footer={
          n && (
            <>
              {!voided && can({ permission: 'accounting.post' }) && (
                <Button variant="ghost" iconLeft={<Ban />} onClick={() => setConfirm(true)}>
                  Anular
                </Button>
              )}
              <StudioSpacer />
              <Button variant="secondary" onClick={onClose}>
                Cerrar
              </Button>
            </>
          )
        }
      >
        {!n ? (
          <Skeleton height={220} radius={16} />
        ) : (
          <div className={s.stack}>
            {voided && (
              <Notice icon={<Ban size={18} />} tone="warning">
                Anulada por {n.voidedBy} el {formatDateTime(n.voidedAt)}. Motivo: {n.voidReason}
              </Notice>
            )}
            <StudioFacts
              items={[
                { label: 'Número', value: n.number },
                { label: 'Fecha contable', value: formatDate(n.date) },
                { label: 'Sucursal', value: n.branch?.name ?? 'Toda la empresa' },
                { label: 'Registró', value: n.createdBy ? `${n.createdBy} · ${formatDateTime(n.createdAt)}` : null },
              ]}
            />
            {n.entry && (
              <StudioSection icon={<NotebookPen size={18} />} title={`Asiento ${n.entry.number ?? ''}`} text="Débitos y créditos registrados por la nota.">
                <Lines lines={n.entry.lines} />
              </StudioSection>
            )}
            {n.voidEntry && (
              <StudioSection icon={<RotateCcw size={18} />} title={`Reverso ${n.voidEntry.number ?? ''}`} text={`Asiento de anulación del ${formatDate(n.voidEntry.date)}: invierte cada línea.`}>
                <Lines lines={n.voidEntry.lines} />
              </StudioSection>
            )}
          </div>
        )}
      </StudioDialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Anular la nota ${n?.number ?? ''}`}
        description="Se registra un asiento de reverso con la fecha de hoy. La nota y su asiento original se conservan. Si el mes de hoy está cerrado, no se puede anular."
        confirmLabel="Anular nota"
        requireReason
        loading={voidNote.isPending}
        onConfirm={doVoid}
      />
    </>
  )
}
