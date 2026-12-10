import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Bug, FlaskConical, Rocket, Server, MonitorSmartphone } from 'lucide-react'
import { AnimatedNumber, Badge, Button, ErrorState, ProgressBar, Skeleton } from '../../../design-system'
import { fadeUp } from '../../../design-system/motion'
import { PART_STATUS, PHASE_STATUS, useDevProgress } from '../../roadmap/api/devProgress.api'
import { toApiError } from '../../../lib/http'
import styles from './DevProgressWidget.module.css'

const pct = (n) => `${n.toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`

/** Widget interno de Nexoon: avance real del desarrollo (CLAUDE.md §13). */
export function DevProgressWidget() {
  const { data, isLoading, isError, error, refetch } = useDevProgress()

  if (isLoading) {
    return (
      <section className={styles.widget}>
        <Skeleton width="40%" height={18} />
        <Skeleton height={12} style={{ marginTop: 24 }} />
        <Skeleton width="70%" height={12} style={{ marginTop: 12 }} />
      </section>
    )
  }

  if (isError) {
    const apiErr = toApiError(error)
    const off = apiErr.status === 404
    return (
      <section className={styles.widget}>
        <ErrorState
          compact
          title={off ? 'El seguimiento del desarrollo está apagado' : 'No se pudo cargar el progreso'}
          message={off ? 'Activa FEATURE_DEV_PROGRESS=true en el backend para verlo aquí.' : apiErr.message}
          onRetry={off ? undefined : refetch}
        />
      </section>
    )
  }

  const current = data.phases.find((p) => p.id === data.currentPhase)
  const status = PHASE_STATUS[current?.status] ?? PHASE_STATUS.pending
  const approved = data.phases.filter((p) => p.status === 'approved').length
  const tests = current?.tests ?? { total: 0, passed: 0 }

  return (
    <motion.section className={styles.widget} variants={fadeUp} initial="initial" animate="animate">
      <div className={styles.widget__grid} aria-hidden="true" />
      <header className={styles.widget__head}>
        <div>
          <Badge tone="dark" dot pulse size="sm">
            Desarrollo · interno Nexoon
          </Badge>
          <h2 className={styles.widget__title}>Avance del proyecto</h2>
        </div>
        <Link to="/roadmap">
          <Button variant="secondary" size="sm" iconRight={<ArrowRight />}>
            Ver roadmap
          </Button>
        </Link>
      </header>

      <div className={styles.widget__body}>
        <div className={styles.widget__global}>
          <div className={styles.widget__percent}>
            <AnimatedNumber value={data.globalProgress} format={pct} duration={1400} />
          </div>
          <span className={styles.widget__caption}>
            avance global ponderado · {approved} de {data.phases.length} fases aprobadas
          </span>
          <ProgressBar value={data.globalProgress} size="lg" className={styles.widget__bar} label="Avance global" labelHidden />
        </div>

        <div className={styles.widget__current}>
          <span className={styles.widget__eyebrow}>
            <Rocket size={14} /> Fase actual
          </span>
          <strong className={styles.widget__phase}>
            {current?.id} · {current?.name}
          </strong>
          <Badge tone={status.tone} size="sm">
            {status.label}
          </Badge>
          <ul className={styles.widget__facts}>
            <li>
              <Server size={14} /> Backend: <b>{PART_STATUS[current?.backend] ?? current?.backend}</b>
            </li>
            <li>
              <MonitorSmartphone size={14} /> Frontend: <b>{PART_STATUS[current?.frontend] ?? current?.frontend}</b>
            </li>
            <li>
              <FlaskConical size={14} /> Pruebas:{' '}
              <b className="nx-num">
                {tests.passed}/{tests.total}
              </b>
            </li>
            <li>
              <Bug size={14} /> Errores conocidos: <b className="nx-num">{data.knownIssues.length}</b>
            </li>
          </ul>
        </div>

        <div className={styles.widget__next}>
          <span className={styles.widget__eyebrow}>Próximos pasos</span>
          <ol>
            {data.nextSteps.slice(0, 3).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
      </div>
    </motion.section>
  )
}
