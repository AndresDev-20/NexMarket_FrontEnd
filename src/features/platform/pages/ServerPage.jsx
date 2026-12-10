import { useId, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useQueryClient } from '@tanstack/react-query'
import { Cpu, Database, FileImage, FileText, HardDrive, MemoryStick, Music, RefreshCw, Server, TrendingUp, Building2, Clock } from 'lucide-react'
import { AnimatedNumber, Badge, Button, Card, ErrorState, PageHeader, Skeleton, TrendChart, toast } from '../../../design-system'
import { staggerContainer, fadeUp } from '../../../design-system/motion'
import { formatDate, formatDateTime } from '../../../lib/format'
import { avatarStyle } from '../../access/visuals'
import { fetchServerUsageFresh, useServerUsage } from '../api/platform.api'
import s from './ServerPage.module.css'

const nf = (d) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: d, minimumFractionDigits: 0 })
/** 1.234.567 bytes → "1,2 MB" (base 1024, como lo muestra el panel de Hostinger). */
function formatBytes(b, digits = 1) {
  const n = Number(b) || 0
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0
  let v = Math.abs(n)
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${n < 0 ? '−' : ''}${nf(v >= 100 || i === 0 ? 0 : digits).format(v)} ${units[i]}`
}
const pct = (used, total) => (total > 0 ? (used / total) * 100 : 0)
const share = (v, total) => {
  const p = pct(v, total)
  return v > 0 && p < 0.1 ? '< 0,1 %' : `${nf(1).format(p)} %`
}
const level = (p) => (p >= 85 ? 'danger' : p >= 65 ? 'warning' : 'ok')
const LEVEL_TEXT = { ok: 'Holgado', warning: 'Atento', danger: 'Casi lleno' }
function duration(sec) {
  const d = Math.floor(sec / 86400)
  const h = Math.floor((sec % 86400) / 3600)
  if (d) return `${d} d ${h} h`
  const m = Math.floor((sec % 3600) / 60)
  return h ? `${h} h ${m} min` : `${m} min`
}

/** Medidor semicircular animado. */
function Gauge({ icon: Icon, label, value, main, sub, note }) {
  const reduce = useReducedMotion()
  const gid = useId().replace(/:/g, '')
  const lv = level(value)
  const R = 80
  const L = Math.PI * R
  const p = Math.min(100, Math.max(0, value))
  return (
    <motion.div className={s.gauge} data-level={lv} variants={fadeUp}>
      <div className={s.gauge__dial}>
        <svg viewBox="0 0 200 116" aria-hidden="true">
          <defs>
            <linearGradient id={gid} x1="0" x2="1">
              <stop offset="0%" stopColor="var(--g-a)" />
              <stop offset="100%" stopColor="var(--g-b)" />
            </linearGradient>
          </defs>
          <path d="M20 100 A80 80 0 0 1 180 100" className={s.gauge__track} />
          {[0.25, 0.5, 0.75].map((t) => {
            const a = Math.PI * (1 - t)
            return <line key={t} x1={100 + 70 * Math.cos(a)} y1={100 - 70 * Math.sin(a)} x2={100 + 62 * Math.cos(a)} y2={100 - 62 * Math.sin(a)} className={s.gauge__tick} />
          })}
          <motion.path
            d="M20 100 A80 80 0 0 1 180 100"
            className={s.gauge__arc}
            stroke={`url(#${gid})`}
            strokeDasharray={L}
            initial={{ strokeDashoffset: L }}
            animate={{ strokeDashoffset: L * (1 - p / 100) }}
            transition={reduce ? { duration: 0 } : { duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }}
          />
        </svg>
        <div className={s.gauge__center}>
          <span className={s.gauge__icon}>
            <Icon size={16} />
          </span>
          <strong className="nx-num">
            <AnimatedNumber value={p} format={(n) => `${nf(0).format(n)} %`} />
          </strong>
        </div>
      </div>
      <div className={s.gauge__text}>
        <span className={s.gauge__label}>
          {label} <em>{LEVEL_TEXT[lv]}</em>
        </span>
        <span className={`${s.gauge__main} nx-num`}>{main}</span>
        <span className={s.gauge__sub}>{sub}</span>
        {note && <span className={s.gauge__note}>{note}</span>}
      </div>
    </motion.div>
  )
}

const SEGMENTS = [
  { key: 'database', label: 'Base de datos', icon: Database, color: 'var(--nx-blue-600)', text: 'Ventas, productos, inventario, contabilidad…' },
  { key: 'files', label: 'Archivos', icon: FileImage, color: 'var(--nx-blue-300)', text: 'Logos, fotos de productos, soportes y canciones' },
  { key: 'other', label: 'Sistema y otros', icon: Server, color: 'var(--nx-silver-500)', text: 'Linux, Docker, registros y respaldos del VPS' },
  { key: 'free', label: 'Libre', icon: HardDrive, color: 'var(--nx-success)', text: 'Espacio disponible' },
]

function DiskBreakdown({ data }) {
  const reduce = useReducedMotion()
  const total = data.host.disk.total
  const values = { database: data.storage.database, files: data.storage.files, other: data.storage.other, free: data.host.disk.free }
  const k = data.storage.fileKinds
  return (
    <Card className={s.card} animated>
      <div className={s.card__head}>
        <div>
          <h3 className={s.card__title}>
            <HardDrive size={18} /> ¿En qué se va el disco?
          </h3>
          <p className={s.card__sub}>
            NexMarket ocupa <strong className="nx-num">{formatBytes(data.storage.app)}</strong> de los {formatBytes(total, 0)} del servidor.
          </p>
        </div>
      </div>
      <div className={s.stack} role="img" aria-label="Reparto del disco">
        {SEGMENTS.map((seg, i) => {
          const w = pct(values[seg.key], total)
          return (
            <motion.span
              key={seg.key}
              className={s.stack__seg}
              style={{ background: seg.color, width: `${Math.max(w, values[seg.key] > 0 ? 0.6 : 0)}%` }}
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.8, delay: 0.15 + i * 0.12, ease: [0.2, 0.8, 0.2, 1] }}
              title={`${seg.label}: ${formatBytes(values[seg.key])}`}
            />
          )
        })}
      </div>
      <ul className={s.legend}>
        {SEGMENTS.map((seg) => (
          <li key={seg.key}>
            <span className={s.legend__dot} style={{ background: seg.color }} />
            <span className={s.legend__text}>
              <strong>{seg.label}</strong>
              <small>{seg.text}</small>
            </span>
            <span className={`${s.legend__value} nx-num`}>
              {formatBytes(values[seg.key])}
              <small>{share(values[seg.key], total)}</small>
            </span>
          </li>
        ))}
      </ul>
      <div className={s.kinds}>
        <span>
          <FileImage size={14} /> Imágenes <strong className="nx-num">{formatBytes(k.images)}</strong>
        </span>
        <span>
          <FileText size={14} /> Documentos <strong className="nx-num">{formatBytes(k.documents)}</strong>
        </span>
        <span>
          <Music size={14} /> Canciones <strong className="nx-num">{formatBytes(k.music)}</strong>
        </span>
      </div>
    </Card>
  )
}

function Growth({ data }) {
  const g = data.growth
  const points = g.points.map((p) => ({ label: formatDate(p.date).slice(0, 5), disk: p.diskUsed / 1024 ** 3, app: p.app / 1024 ** 3 }))
  const months = g.daysToFull != null ? g.daysToFull / 30 : null
  return (
    <Card className={s.card} animated>
      <div className={s.card__head}>
        <div>
          <h3 className={s.card__title}>
            <TrendingUp size={18} /> Crecimiento
          </h3>
          <p className={s.card__sub}>Se guarda una foto del uso cada día{g.since ? `, desde el ${formatDate(g.since)}` : ''}.</p>
        </div>
      </div>
      {points.length >= 2 ? (
        <>
          <div className={s.chart}>
            <TrendChart
              data={points}
              series={[
                { key: 'disk', name: 'Disco usado' },
                { key: 'app', name: 'NexMarket' },
              ]}
              formatValue={(v) => `${nf(2).format(v)} GB`}
              formatAxis={(v) => `${nf(1).format(v)} GB`}
            />
          </div>
          <div className={s.forecast} data-level={months != null && months < 3 ? 'danger' : months != null && months < 12 ? 'warning' : 'ok'}>
            {g.perDay > 0 ? (
              <>
                Crece unos <strong className="nx-num">{formatBytes(g.perDay)}</strong> por día.{' '}
                {months != null && (months >= 24 ? <>A este ritmo, el disco alcanza para <strong>más de 2 años</strong>.</> : <>A este ritmo, el disco se llenaría en unos <strong className="nx-num">{months < 1 ? `${g.daysToFull} días` : Math.round(months) === 1 ? '1 mes' : `${nf(0).format(months)} meses`}</strong>.</>)}
              </>
            ) : (
              <>El uso del disco no ha crecido en este periodo.</>
            )}
          </div>
        </>
      ) : (
        <div className={s.waiting}>
          <Clock size={22} />
          <p>
            <strong>Aún no hay suficientes días.</strong> Mañana aparece la primera comparación; con unas semanas verás cuánto crece por día y cuándo se llenaría el disco.
          </p>
        </div>
      )}
    </Card>
  )
}

function Companies({ data }) {
  const reduce = useReducedMotion()
  const list = data.companies
  const max = Math.max(1, ...list.map((c) => c.total))
  const sum = list.reduce((a, c) => a + c.total, 0)
  return (
    <Card className={s.card} animated>
      <div className={s.card__head}>
        <div>
          <h3 className={s.card__title}>
            <Building2 size={18} /> Por empresa
          </h3>
          <p className={s.card__sub}>
            {list.length} {list.length === 1 ? 'empresa' : 'empresas'} · <span className="nx-num">{formatBytes(sum)}</span> entre datos y archivos. Lo de la plataforma (usuarios, canciones, configuración) suma{' '}
            <span className="nx-num">{formatBytes(data.storage.platform)}</span>.
          </p>
        </div>
      </div>
      {list.length === 0 ? (
        <p className={s.card__sub}>Aún no hay empresas.</p>
      ) : (
        <motion.ol className={s.companies} variants={staggerContainer(0.05, 0.1)} initial="initial" animate="animate">
          {list.map((c, i) => (
            <motion.li key={c.uuid} className={s.company} variants={fadeUp}>
              <span className={s.company__rank}>{i + 1}</span>
              <span className={s.company__avatar} style={avatarStyle(c.name)}>
                {c.name.slice(0, 2).toUpperCase()}
              </span>
              <div className={s.company__body}>
                <div className={s.company__top}>
                  <strong>{c.name}</strong>
                  {c.status !== 'active' && (
                    <Badge tone="danger" size="sm">
                      Suspendida
                    </Badge>
                  )}
                  <span className={`${s.company__total} nx-num`}>{formatBytes(c.total)}</span>
                </div>
                <div className={s.company__bar}>
                  <motion.span
                    className={s.company__db}
                    initial={reduce ? false : { width: 0 }}
                    animate={{ width: `${(c.dbBytes / max) * 100}%` }}
                    transition={{ duration: 0.9, delay: 0.2 + i * 0.05, ease: [0.2, 0.8, 0.2, 1] }}
                  />
                  <motion.span
                    className={s.company__files}
                    initial={reduce ? false : { width: 0 }}
                    animate={{ width: `${(c.filesBytes / max) * 100}%` }}
                    transition={{ duration: 0.9, delay: 0.3 + i * 0.05, ease: [0.2, 0.8, 0.2, 1] }}
                  />
                </div>
                <div className={`${s.company__meta} nx-num`}>
                  <span>
                    <i className={s.dot} data-k="db" /> Datos {formatBytes(c.dbBytes)} · {nf(0).format(c.rows)} registros
                  </span>
                  <span>
                    <i className={s.dot} data-k="files" /> Archivos {formatBytes(c.filesBytes)} · {nf(0).format(c.files)}
                  </span>
                  {c.growth != null && c.growth !== 0 && <span className={s.company__growth}>{c.growth > 0 ? '▲' : '▼'} {formatBytes(Math.abs(c.growth))} en el periodo</span>}
                </div>
              </div>
            </motion.li>
          ))}
        </motion.ol>
      )}
      <p className={s.footnote}>Los datos de cada empresa se calculan repartiendo cada tabla según cuántos registros tiene; los archivos son exactos.</p>
    </Card>
  )
}

export function ServerPage() {
  const query = useServerUsage()
  const qc = useQueryClient()
  const [measuring, setMeasuring] = useState(false)
  const data = query.data
  const measure = async () => {
    setMeasuring(true)
    try {
      qc.setQueryData(['platform', 'server'], await fetchServerUsageFresh())
      toast.success('Medición actualizada')
    } catch {
      toast.error('No se pudo medir el servidor')
    } finally {
      setMeasuring(false)
    }
  }
  const h = data?.host
  const diskP = h ? pct(h.disk.used, h.disk.total) : 0
  const memP = h ? pct(h.memory.used, h.memory.total) : 0
  const worst = Math.max(diskP, memP, h?.cpu.usage ?? 0)

  return (
    <>
      <PageHeader
        title="Servidor"
        description="Cuánto del VPS usa NexMarket, en total y por empresa. Solo lo ve el equipo de Nexoon."
        breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Servidor' }]}
        actions={
          <Button variant="secondary" iconLeft={<RefreshCw className={measuring ? s.spin : undefined} />} onClick={measure} loading={measuring} disabled={!data}>
            Medir ahora
          </Button>
        }
      />
      {query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : !data ? (
        <div className={s.page}>
          <Skeleton height={300} radius={20} />
          <div className={s.grid}>
            <Skeleton height={340} radius={16} />
            <Skeleton height={340} radius={16} />
          </div>
        </div>
      ) : (
        <div className={s.page}>
          <motion.section className={s.hero} data-level={level(worst)} variants={staggerContainer(0.09)} initial="initial" animate="animate">
            <div className={s.hero__circuit} aria-hidden="true" />
            <motion.div className={s.hero__head} variants={fadeUp}>
              <span className={s.hero__chip}>
                <Server size={14} /> {h.plan}
              </span>
              <span className={s.hero__status}>
                <span className={s.pulse} /> {worst >= 85 ? 'Necesita atención' : worst >= 65 ? 'Funcionando, vigila el uso' : 'Todo funcionando bien'}
              </span>
              <span className={s.hero__meta}>
                Encendido hace {duration(h.uptime.server)} · medido {formatDateTime(data.measuredAt)}
              </span>
            </motion.div>
            <div className={s.gauges}>
              <Gauge icon={HardDrive} label="Disco" value={diskP} main={`${formatBytes(h.disk.used)} de ${formatBytes(h.disk.total, 0)}`} sub={`${formatBytes(h.disk.free)} libres`} />
              <Gauge icon={MemoryStick} label="Memoria RAM" value={memP} main={`${formatBytes(h.memory.used)} de ${formatBytes(h.memory.total, 0)}`} sub={`${formatBytes(h.memory.free)} libres`} note={`La app usa ${formatBytes(h.memory.app)}`} />
              <Gauge icon={Cpu} label="Procesador" value={h.cpu.usage} main={`${h.cpu.cores} núcleos`} sub={h.cpu.load.some((x) => x > 0) ? `Carga ${h.cpu.load.map((x) => nf(2).format(x)).join(' · ')}` : 'Uso medido en este momento'} note={h.cpu.load.some((x) => x > 0) ? 'Carga de 1, 5 y 15 minutos' : null} />
            </div>
          </motion.section>
          <div className={s.grid}>
            <DiskBreakdown data={data} />
            <Growth data={data} />
          </div>
          <Companies data={data} />
        </div>
      )}
    </>
  )
}
