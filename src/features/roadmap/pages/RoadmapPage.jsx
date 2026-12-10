import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Bug, CheckCircle2, ChevronDown, Circle, FlaskConical, ListChecks, Rocket, Sparkles } from 'lucide-react'
import { AnimatedNumber, Badge, Card, ErrorState, PageHeader, ProgressBar, ProgressRing, Skeleton } from '../../../design-system'
import { EASE, fadeUp, staggerContainer } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatDate, formatDateTime } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { PART_STATUS, PHASE_STATUS, useDevProgress } from '../api/devProgress.api'
import styles from './RoadmapPage.module.css'

const pct = (n) => `${Math.round(n)} %`

function PhaseItem({ phase, isCurrent, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen)
  const status = PHASE_STATUS[phase.status] ?? PHASE_STATUS.pending
  const done = phase.status === 'approved'
  const panelId = `phase-${phase.id}`

  return (
    <motion.li className={cn(styles.phase, done && styles['phase--done'], isCurrent && styles['phase--current'])} variants={fadeUp}>
      <span className={styles.phase__node} aria-hidden="true">
        {done ? <CheckCircle2 size={18} /> : isCurrent ? <Rocket size={15} /> : <Circle size={12} />}
      </span>

      <div className={styles.phase__card}>
        <button type="button" className={styles.phase__head} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={panelId}>
          <span className={styles.phase__id}>{phase.id}</span>
          <span className={styles.phase__name}>{phase.name}</span>
          <Badge tone={status.tone} size="sm" dot={isCurrent} pulse={isCurrent}>
            {status.label}
          </Badge>
          <span className={styles.phase__progress}>
            <ProgressBar value={phase.progress} size="sm" tone={done ? 'success' : 'brand'} label={`Avance ${phase.id}`} labelHidden />
            <span className="nx-num">
              {phase.tasksDone}/{phase.taskCount}
            </span>
          </span>
          <ChevronDown size={18} className={cn(styles.phase__chevron, open && styles['phase__chevron--open'])} />
        </button>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              id={panelId}
              className={styles.phase__body}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE } }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              <div className={styles.phase__meta}>
                <span>
                  Backend: <b>{PART_STATUS[phase.backend] ?? phase.backend}</b>
                </span>
                <span>
                  Frontend: <b>{PART_STATUS[phase.frontend] ?? phase.frontend}</b>
                </span>
                <span>
                  Peso: <b>{phase.weight}</b>
                </span>
                {phase.tests?.total > 0 && (
                  <span>
                    Pruebas:{' '}
                    <b className="nx-num">
                      {phase.tests.passed}/{phase.tests.total}
                    </b>
                  </span>
                )}
                {phase.approvedByUserAt && (
                  <span>
                    Aprobada: <b>{formatDate(phase.approvedByUserAt)}</b>
                  </span>
                )}
              </div>
              {phase.notes && <p className={styles.phase__notes}>{phase.notes}</p>}
              <ul className={styles.tasks}>
                {phase.tasks.map((t) => (
                  <li key={t.id} className={cn(t.done && styles['tasks__item--done'])}>
                    {t.done ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                    <span className={styles.tasks__id}>{t.id}</span>
                    {t.title}
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.li>
  )
}

/** Roadmap del proyecto (herramienta interna Nexoon, CLAUDE.md §13). */
export function RoadmapPage() {
  const { data, isLoading, isError, error, refetch } = useDevProgress()

  const header = (
    <PageHeader
      title="Roadmap del proyecto"
      description="Avance real del desarrollo de NexMarket: tareas completadas y probadas por fase, ponderadas por su peso."
      breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Roadmap' }]}
    />
  )

  if (isLoading) {
    return (
      <>
        {header}
        <Skeleton height={180} radius={22} />
        <Skeleton height={64} style={{ marginTop: 16 }} />
        <Skeleton height={64} style={{ marginTop: 12 }} />
      </>
    )
  }

  if (isError) {
    const e = toApiError(error)
    return (
      <>
        {header}
        <Card>
          <ErrorState
            title={e.status === 404 ? 'El seguimiento del desarrollo está apagado' : 'No se pudo cargar el roadmap'}
            message={e.status === 404 ? 'Activa FEATURE_DEV_PROGRESS=true en el backend.' : e.message}
            requestId={e.requestId}
            onRetry={e.status === 404 ? undefined : refetch}
          />
        </Card>
      </>
    )
  }

  const approved = data.phases.filter((p) => p.status === 'approved').length
  const taskTotal = data.phases.reduce((s, p) => s + p.taskCount, 0)
  const taskDone = data.phases.reduce((s, p) => s + p.tasksDone, 0)
  const testsPassed = data.phases.reduce((s, p) => s + (p.tests?.passed ?? 0), 0)
  const current = data.phases.find((p) => p.id === data.currentPhase)

  return (
    <>
      {header}

      <motion.section className={styles.hero} variants={fadeUp} initial="initial" animate="animate">
        <ProgressRing value={data.globalProgress} size={168} stroke={12} tone="dark">
          <div className={styles.hero__ring}>
            <AnimatedNumber value={data.globalProgress} format={pct} duration={1400} className={styles.hero__ringValue} />
            <span>avance global</span>
          </div>
        </ProgressRing>

        <div className={styles.hero__info}>
          <Badge tone="dark" dot pulse>
            Fase actual · {current?.id}
          </Badge>
          <h2 className={styles.hero__title}>{current?.name}</h2>
          <p className={styles.hero__updated}>Actualizado el {formatDateTime(data.updatedAt)}</p>
          <div className={styles.hero__stats}>
            <div>
              <Sparkles size={16} />
              <strong className="nx-num">
                <AnimatedNumber value={approved} /> / {data.phases.length}
              </strong>
              <span>fases aprobadas</span>
            </div>
            <div>
              <ListChecks size={16} />
              <strong className="nx-num">
                <AnimatedNumber value={taskDone} /> / {taskTotal}
              </strong>
              <span>tareas completadas</span>
            </div>
            <div>
              <FlaskConical size={16} />
              <strong className="nx-num">
                <AnimatedNumber value={testsPassed} />
              </strong>
              <span>pruebas aprobadas</span>
            </div>
          </div>
        </div>
      </motion.section>

      <div className={styles.layout}>
        <motion.ol className={styles.timeline} variants={staggerContainer(0.04, 0.15)} initial="initial" animate="animate">
          {data.phases.map((p) => (
            <PhaseItem key={p.id} phase={p} isCurrent={p.id === data.currentPhase} defaultOpen={p.id === data.currentPhase} />
          ))}
        </motion.ol>

        <aside className={styles.side}>
          <Card title="Próximos pasos" animated>
            <ol className={styles.list}>
              {data.nextSteps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </Card>
          <Card title="Errores conocidos" description={data.knownIssues.length ? undefined : 'Sin errores abiertos'} animated>
            <ul className={cn(styles.list, styles['list--issues'])}>
              {data.knownIssues.map((s) => (
                <li key={s}>
                  <Bug size={14} />
                  {s}
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>
    </>
  )
}
