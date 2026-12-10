import { motion } from 'motion/react'
import { BarChart3, Boxes, ShieldCheck, Wallet } from 'lucide-react'
import { Logo } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import styles from './BrandPanel.module.css'
import { SeasonScene } from '../../seasons/SeasonScene'

// Trazas de circuito (rutas ortogonales con esquinas a 45°), inspiradas en el logo.
const TRACES = [
  'M-20 120 H180 L220 160 H420',
  'M-20 220 H120 L160 180 H360 L400 220 H620',
  'M60 -20 V80 L100 120 V300',
  'M520 -20 V140 L480 180 V420',
  'M-20 520 H200 L240 480 H460 L500 520 H700',
  'M300 760 V600 L340 560 H560',
  'M-20 660 H140 L180 700 V820',
  'M640 300 H520 L480 340 V460',
]
const NODES = [
  [180, 120], [420, 160], [360, 180], [100, 120], [520, 140], [240, 480], [460, 480], [340, 560], [180, 700], [520, 300],
]

const FEATURES = [
  { icon: Boxes, text: 'Inventario y costos al día en cada sucursal' },
  { icon: Wallet, text: 'Caja y punto de venta veloces, con cierres que cuadran' },
  { icon: BarChart3, text: 'Reportes de utilidad reales, no estimados a ojo' },
  { icon: ShieldCheck, text: 'Cada operación auditada y protegida' },
]

export function BrandPanel() {
  return (
    <aside className={styles.brand}>
      <div className={styles.brand__orb} data-orb="1" />
      <div className={styles.brand__orb} data-orb="2" />

      <svg className={styles.brand__circuit} viewBox="0 0 640 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g className={styles.traces}>
          {TRACES.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <g className={styles.pulses}>
          {TRACES.map((d, i) => (
            <path key={d} d={d} style={{ animationDelay: `${i * 0.7}s`, animationDuration: `${5 + (i % 3)}s` }} />
          ))}
        </g>
        <g className={styles.nodes}>
          {NODES.map(([x, y], i) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="3.5" style={{ animationDelay: `${i * 0.35}s` }} />
          ))}
        </g>
      </svg>

      <div className={styles.brand__content}>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}>
          <Logo variant="horizontal-dark" height={38} />
        </motion.div>

        <div className={styles.brand__hero}>
          <motion.h1
            className={styles.brand__title}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
          >
            {/* El espacio evita que el lector de pantalla junte «negocioen» por el salto de línea */}
            Todo tu negocio{' '}
            <br />
            <span>en un solo lugar.</span>
          </motion.h1>
          <motion.p className={styles.brand__lead} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2, ease: EASE }}>
            Inventario, compras, ventas, cajas y cartera conectados, para que cada peso cuadre.
          </motion.p>

          <motion.ul className={styles.brand__features} initial="initial" animate="animate" variants={{ animate: { transition: { staggerChildren: 0.08, delayChildren: 0.35 } } }}>
            {FEATURES.map(({ icon: Icon, text }) => (
              <motion.li key={text} variants={{ initial: { opacity: 0, x: -12 }, animate: { opacity: 1, x: 0, transition: { duration: 0.45, ease: EASE } } }}>
                <span className={styles.brand__featureIcon}>
                  <Icon size={16} />
                </span>
                {text}
              </motion.li>
            ))}
          </motion.ul>
          <SeasonScene className={styles.brand__season} />
        </div>

        <p className={styles.brand__foot}>Un producto de Nexoon · Software · Automatizaciones · Inteligencia Artificial</p>
      </div>
    </aside>
  )
}
