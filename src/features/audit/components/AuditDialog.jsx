import { useState } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, FileDiff, History, LifeBuoy, ShieldCheck } from 'lucide-react'
import { Badge, Button, ErrorState, Skeleton, StudioDialog, StudioFacts, StudioPreview, StudioSection, StudioSpacer } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatDateTime } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { Notice } from '../../settings/components/SettingsSection'
import { useAuditLog } from '../api/audit.api'
import { describe, fieldLabel, moduleOf, show } from '../labels'
import s from './audit.module.css'

/** Tabla de diferencias: solo lo que cambió (con opción de ver todo). */
function Diff({ rows }) {
  const [all, setAll] = useState(false)
  const changed = rows.filter((r) => r.changed)
  const list = all ? rows : changed
  if (rows.length === 0) return <p className={s.muted}>Este evento no guarda valores anteriores ni nuevos.</p>
  return (
    <div className={s.diff}>
      <div className={cn(s.diff__row, s['diff__row--head'])}>
        <span>Campo</span>
        <span>Antes</span>
        <span aria-hidden="true" />
        <span>Después</span>
      </div>
      {list.map((r, i) => (
        <motion.div key={r.field} className={cn(s.diff__row, r.changed && s['diff__row--changed'])} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 12) * 0.025, ease: EASE } }}>
          <span className={s.diff__field}>{fieldLabel(r.field)}</span>
          <span className={cn(s.diff__val, r.changed && r.before !== null && s['diff__val--old'])}>{show(r.before)}</span>
          <ArrowRight size={14} className={s.diff__arrow} aria-hidden="true" />
          <span className={cn(s.diff__val, r.changed && r.after !== null && s['diff__val--new'])}>{show(r.after)}</span>
        </motion.div>
      ))}
      {changed.length !== rows.length && (
        <button type="button" className={s.link} onClick={() => setAll((v) => !v)}>
          {all ? `Ver solo lo que cambió (${changed.length})` : `Ver todos los campos (${rows.length})`}
        </button>
      )}
    </div>
  )
}

/** Detalle de un registro de auditoría. */
export function AuditDialog({ id, onClose, onFilterEntity }) {
  const q = useAuditLog(id)
  const r = q.data
  const m = r ? moduleOf(r.module) : null
  const Icon = m?.icon ?? FileDiff
  return (
    <StudioDialog
      open={Boolean(id)}
      onOpenChange={(v) => !v && onClose()}
      kicker="Auditoría"
      kickerIcon={<ShieldCheck size={16} />}
      preview={
        r && (
          <StudioPreview
            media={<Icon size={28} />}
            mediaStyle={{ background: m.color, color: '#fff' }}
            title={r.user?.name ?? 'Sistema'}
            subtitle={m.label}
            highlight={{ label: 'Campos que cambiaron', value: String(r.changes), badge: r.support ? 'Soporte Nexoon' : undefined, tone: r.support ? 'loss' : 'neutral' }}
            chips={[r.branch && { key: 'b', label: r.branch.name }, r.authorizedBy && { key: 'a', label: `Autorizó ${r.authorizedBy.name}` }].filter(Boolean)}
          />
        )
      }
      step="ver"
      eyebrow={r ? formatDateTime(r.at) : null}
      title={r ? `${r.user?.name ?? 'El sistema'} ${describe(r)}` : 'Registro de auditoría'}
      description={r ? `${m.label}${r.branch ? ` · ${r.branch.name}` : ''}` : null}
      loading={!r && !q.isError}
      asideNote="La auditoría no se puede editar ni borrar: es el registro permanente de lo que pasó."
      footer={
        <>
          {r?.entityId && onFilterEntity && (
            <Button variant="ghost" iconLeft={<History />} onClick={() => onFilterEntity(r.entityType, r.entityId, r.ref)} title="Todo el historial de este registro">
              Ver historial
            </Button>
          )}
          <StudioSpacer />
          <Button variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
        </>
      }
    >
      {q.isError ? (
        <ErrorState description={toApiError(q.error).message} onRetry={q.refetch} />
      ) : !r ? (
        <Skeleton height={220} radius={16} />
      ) : (
        <div className={s.detail}>
          {r.support && (
            <Notice icon={<LifeBuoy size={18} />} tone="warning">
              Hecho por el soporte de Nexoon
              {r.supportSession ? ` (${r.supportSession.agent?.name ?? 'agente'}) · motivo: «${r.supportSession.reason}» · sesión del ${formatDateTime(r.supportSession.startedAt)}${r.supportSession.endedAt ? ` al ${formatDateTime(r.supportSession.endedAt)}` : ''}` : ''}.
            </Notice>
          )}
          <StudioFacts
            items={[
              { label: 'Motivo', value: r.reason },
              { label: 'Autorizó', value: r.authorizedBy?.name },
              { label: 'Registro', value: r.ref ?? r.entityId },
              { label: 'Usuario', value: r.user ? `${r.user.name} · ${r.user.username}` : 'Proceso automático del sistema' },
              { label: 'Dirección IP', value: r.ip },
              { label: 'Navegador', value: r.userAgent },
              { label: 'Id de operación', value: r.requestId },
            ]}
          />
          <StudioSection icon={<FileDiff size={18} />} title="Antes y después" text="Lo resaltado es lo que cambió con esta acción.">
            <Diff rows={r.diff} />
          </StudioSection>
          {r.platformRole && (
            <Badge tone="info" size="sm">
              Rol de plataforma: {r.platformRole}
            </Badge>
          )}
        </div>
      )}
    </StudioDialog>
  )
}
