import { useDeferredValue, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import dayjs from 'dayjs'
import { FileSpreadsheet, History, LifeBuoy, Search, ShieldCheck, X } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { Badge, Button, EmptyState, ErrorState, Input, Select, Skeleton, Switch, toast } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatLongDate } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { Pager, Segmented } from '../../inventory/components/InvUi'
import { downloadAudit, useAuditFacets, useAuditLogs } from '../api/audit.api'
import { AuditDialog } from '../components/AuditDialog'
import { QUICK, describe, moduleOf } from '../labels'
import cat from '../../catalog/pages/catalog.module.css'
import s from '../components/audit.module.css'

const PAGE = 50
const ymd = (d) => d.format('YYYY-MM-DD')

export function AuditLayout() {
  return (
    <ModuleLayout
      icon={ShieldCheck}
      title="Auditoría"
      description="Quién hizo qué, cuándo y desde dónde: precios, anulaciones, cierres de caja, permisos, accesos y más. Es un registro permanente que nadie puede editar ni borrar."
      breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Auditoría' }]}
      sections={[{ to: '/auditoria', label: 'Actividad', icon: History }]}
      layoutId="audit-pill"
      navLabel="Secciones de auditoría"
    />
  )
}

/** Filtros en la URL: así «Ver historial» desde una ficha llega ya filtrado y el enlace se puede compartir. */
function useAuditParams() {
  const [sp, setSp] = useSearchParams()
  const get = (k) => sp.get(k) || undefined
  const quick = get('p') ?? (get('from') ? 'custom' : 'week')
  const today = dayjs()
  const range =
    quick === 'all'
      ? [ymd(today.subtract(3, 'year').add(1, 'day')), ymd(today)]
      : quick === 'custom'
        ? [get('from') ?? ymd(today.subtract(6, 'day')), get('to') ?? ymd(today)]
        : [ymd(today.subtract(QUICK.find((x) => x.value === quick)?.days ?? 6, 'day')), ymd(today)]
  const set = (patch) =>
    setSp(
      (cur) => {
        const next = new URLSearchParams(cur)
        for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k))
        if (!('page' in patch)) next.delete('page')
        return next
      },
      { replace: true }
    )
  return {
    quick,
    page: Number(get('page') ?? 1),
    filters: { from: range[0], to: range[1], module: get('module'), userId: get('user'), branchId: get('branch'), support: get('support') === '1', entityType: get('et'), entityId: get('eid') },
    entityRef: get('ref'),
    q: get('q') ?? '',
    set,
  }
}

function groupByDay(rows) {
  const groups = []
  for (const r of rows) {
    const key = dayjs(r.at).format('YYYY-MM-DD')
    if (groups.at(-1)?.key !== key) groups.push({ key, rows: [] })
    groups.at(-1).rows.push(r)
  }
  return groups
}

export function AuditPage() {
  const { branches, can } = useAuth()
  const ap = useAuditParams()
  const facets = useAuditFacets().data
  const [q, setQ] = useState(ap.q)
  const search = useDeferredValue(q.trim())
  const [openId, setOpenId] = useState(null)
  const [busy, setBusy] = useState(false)
  const { set } = ap
  useEffect(() => {
    if (search !== ap.q) set({ q: search })
  }, [search, ap.q, set])
  const params = { ...ap.filters, ...(ap.q && { q: ap.q }) }
  const query = useAuditLogs({ ...params, page: ap.page, pageSize: PAGE })
  const rows = query.data?.data

  const exportXlsx = async () => {
    setBusy(true)
    try {
      await downloadAudit(params)
    } catch (err) {
      toast.error(toApiError(err).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <SettingsSection
      title="Actividad"
      description="Toca un evento para ver el antes y el después. Los filtros quedan en el enlace, así puedes compartir una búsqueda."
      action={
        can({ permission: 'reports.export' }) && (
          <Button variant="secondary" iconLeft={<FileSpreadsheet />} loading={busy} onClick={exportXlsx}>
            Exportar a Excel
          </Button>
        )
      }
    >
      <div className={s.stack}>
        <div className={s.filters}>
          <label className={cat.search}>
            <Search size={17} />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Motivo, acción o id de operación…" aria-label="Buscar en la auditoría" />
            {q && (
              <button type="button" className={cat.search__clear} onClick={() => setQ('')} aria-label="Limpiar búsqueda">
                <X size={14} />
              </button>
            )}
          </label>
          <div className={s.filters__row}>
            <Segmented
              label="Periodo"
              layoutId="audit-quick"
              value={ap.quick}
              onChange={(v) => ap.set({ p: v, from: null, to: null })}
              options={[...QUICK.map((x) => ({ value: x.value, label: x.label })), ...(ap.quick === 'custom' ? [{ value: 'custom', label: 'Fechas' }] : []), ...(ap.quick === 'all' ? [{ value: 'all', label: '3 años' }] : [])]}
            />
            <div className={s.dates}>
              <Input aria-label="Desde" type="date" size="sm" value={ap.filters.from} max={ap.filters.to} onChange={(e) => e.target.value && ap.set({ p: 'custom', from: e.target.value, to: ap.filters.to })} />
              <span>a</span>
              <Input aria-label="Hasta" type="date" size="sm" value={ap.filters.to} min={ap.filters.from} onChange={(e) => e.target.value && ap.set({ p: 'custom', from: ap.filters.from, to: e.target.value })} />
            </div>
          </div>
          <div className={s.filters__grid}>
            <Select aria-label="Módulo" size="sm" value={ap.filters.module ?? 'all'} onValueChange={(v) => ap.set({ module: v === 'all' ? null : v })} options={[{ value: 'all', label: 'Todos los módulos' }, ...(facets?.modules ?? []).map((m) => ({ value: m, label: moduleOf(m).label }))]} />
            <Select aria-label="Usuario" size="sm" value={ap.filters.userId ?? 'all'} onValueChange={(v) => ap.set({ user: v === 'all' ? null : v })} options={[{ value: 'all', label: 'Todos los usuarios' }, ...(facets?.users ?? []).map((u) => ({ value: u.uuid, label: u.name }))]} />
            {branches.length > 1 && <Select aria-label="Sucursal" size="sm" value={ap.filters.branchId ?? 'all'} onValueChange={(v) => ap.set({ branch: v === 'all' ? null : v })} options={[{ value: 'all', label: 'Todas mis sucursales' }, ...branches.map((b) => ({ value: b.uuid, label: b.name }))]} />}
            <div className={s.toggle}>
              <Switch label="Solo soporte Nexoon" checked={ap.filters.support} onCheckedChange={(v) => ap.set({ support: v ? '1' : null })} />
            </div>
          </div>
          {ap.filters.entityId && (
            <div className={s.entity}>
              <History size={15} />
              <span>
                Historial de <strong>{ap.entityRef ?? ap.filters.entityId}</strong>
              </span>
              <button type="button" onClick={() => ap.set({ et: null, eid: null, ref: null, p: ap.quick === 'all' ? null : ap.quick })} aria-label="Quitar filtro de registro">
                <X size={14} />
              </button>
            </div>
          )}
        </div>

        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <Skeleton height={320} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<ShieldCheck />} title="No hay actividad con estos filtros" description="Amplía el periodo o quita algún filtro." />
        ) : (
          <div className={s.timeline}>
            {groupByDay(rows).map((g) => (
              <section key={g.key} className={s.day}>
                <h3 className={s.day__title}>{formatLongDate(dayjs(g.key).toDate())}</h3>
                <ol className={s.events}>
                  {g.rows.map((r, i) => {
                    const m = moduleOf(r.module)
                    const Icon = m.icon
                    return (
                      <motion.li key={r.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0, transition: { delay: Math.min(i, 12) * 0.025, ease: EASE } }}>
                        <button type="button" className={s.event} onClick={() => setOpenId(r.id)}>
                          <span className={s.event__icon} style={{ background: m.color }}>
                            <Icon size={17} />
                          </span>
                          <span className={s.event__body}>
                            <span className={s.event__text}>
                              <strong>{r.user?.name ?? 'Sistema'}</strong> {describe(r)}
                            </span>
                            <small>
                              {dayjs(r.at).format('h:mm a')} · {m.label}
                              {r.branch && ` · ${r.branch.name}`}
                              {r.reason && ` · «${r.reason}»`}
                            </small>
                          </span>
                          <span className={s.event__end}>
                            {r.support && (
                              <Badge size="sm" tone="warning" icon={<LifeBuoy size={12} />}>
                                Soporte
                              </Badge>
                            )}
                            {r.authorizedBy && <Badge size="sm" tone="info">Autorizado</Badge>}
                            {r.changes > 0 && <Badge size="sm">{r.changes} cambios</Badge>}
                          </span>
                        </button>
                      </motion.li>
                    )
                  })}
                </ol>
              </section>
            ))}
          </div>
        )}
        <Pager page={ap.page} pageSize={PAGE} total={query.data?.meta.total ?? 0} onPage={(p) => ap.set({ page: p > 1 ? String(p) : null })} />
      </div>
      <AuditDialog key={openId} id={openId} onClose={() => setOpenId(null)} onFilterEntity={(et, eid, ref) => {
        setOpenId(null)
        ap.set({ et, eid, ref, p: 'all', from: null, to: null })
      }} />
    </SettingsSection>
  )
}
