import { motion } from 'motion/react'
import { AlertTriangle } from 'lucide-react'
import { Badge } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatDate } from '../../../lib/format'
import { Notice, SettingsSection } from '../../settings/components/SettingsSection'
import { useReportParams } from '../../reports/components/useReportParams'
import { useBalanceSheet, useIncomeStatement } from '../api/accounting.api'
import { AccFilters, Amount, Balanced, Code, Load, Tile } from '../components/AccUi'
import { money, num } from '../labels'
import s from '../components/accounting.module.css'

/** Grupos (2 dígitos) con sus cuentas (4 dígitos). */
function Groups({ groups }) {
  return groups.map((g) => (
    <div key={g.code}>
      <div className={cn(s.line, s['line--group'])}>
        <span>
          <Code code={g.code} /> {g.name}
        </span>
        <Amount value={g.amount} strong />
      </div>
      {g.children.map((c) => (
        <div key={c.code} className={cn(s.line, s['line--child'])}>
          <span>
            <Code code={c.code} /> {c.name}{' '}
            {c.computed && (
              <Badge size="sm" tone="info">
                Calculado
              </Badge>
            )}
          </span>
          <Amount value={c.amount} />
        </div>
      ))}
    </div>
  ))
}

function Sheet({ title, total, color, children, i = 0 }) {
  return (
    <motion.section className={s.sheet} style={{ '--c': color }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.08, ease: EASE } }}>
      <header className={s.sheet__head}>
        <h3>{title}</h3>
        <strong>{money(total)}</strong>
      </header>
      {children}
    </motion.section>
  )
}

export function BalanceSheetPage() {
  const rp = useReportParams()
  const q = useBalanceSheet({ to: rp.params.to, branchId: rp.params.branchId })
  return (
    <SettingsSection title="Estado de situación financiera" description="Lo que la empresa tiene (activo), lo que debe (pasivo) y lo que es de los dueños (patrimonio) a una fecha de corte.">
      <div className={s.stack}>
        <AccFilters rp={rp} kind="balance-sheet" asOf />
        <Load q={q}>
          {(r) => (
            <>
              <motion.div className={s.equation} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1, transition: { ease: EASE } }}>
                <span className={s.equation__item}>
                  <small>Activo</small>
                  <strong>{money(r.assets.total)}</strong>
                </span>
                <span className={s.equation__op}>=</span>
                <span className={s.equation__item}>
                  <small>Pasivo</small>
                  <strong>{money(r.liabilities.total)}</strong>
                </span>
                <span className={s.equation__op}>+</span>
                <span className={s.equation__item}>
                  <small>Patrimonio</small>
                  <strong>{money(r.equity.total)}</strong>
                </span>
                <Balanced ok={r.balanced} label="Cuadra" />
              </motion.div>
              <div className={s.statement}>
                <Sheet title="Activo" total={r.assets.total} color="#1e6bff">
                  {r.assets.groups.length ? <Groups groups={r.assets.groups} /> : <div className={s.line}>Sin saldos</div>}
                  <div className={cn(s.line, s['line--final'])}>
                    <span>Total activo</span>
                    <Amount value={r.assets.total} strong />
                  </div>
                </Sheet>
                <div className={s.stack}>
                  <Sheet i={1} title="Pasivo" total={r.liabilities.total} color="#f59e0b">
                    {r.liabilities.groups.length ? <Groups groups={r.liabilities.groups} /> : <div className={s.line}>Sin saldos</div>}
                  </Sheet>
                  <Sheet i={2} title="Patrimonio" total={r.equity.total} color="#7c3aed">
                    <Groups groups={r.equity.groups} />
                    <div className={cn(s.line, s['line--group'])}>
                      <span>Resultado del ejercicio (año en curso)</span>
                      <Amount value={r.equity.yearResult} strong />
                    </div>
                    <div className={cn(s.line, s['line--final'])}>
                      <span>Total pasivo + patrimonio</span>
                      <Amount value={r.liabilitiesAndEquity} strong />
                    </div>
                  </Sheet>
                </div>
              </div>
              <Notice icon={<AlertTriangle size={16} />}>
                Corte al {formatDate(r.to)}{r.branch ? ` · sucursal ${r.branch.name}` : ''}. El resultado del ejercicio son los ingresos menos costos y gastos desde el 1 de enero; lo de años anteriores aparece calculado en 3705. Información de apoyo: la revisa y certifica el contador.
              </Notice>
            </>
          )}
        </Load>
      </div>
    </SettingsSection>
  )
}

/** Bloque del estado de resultados: el grupo y sus cuentas. */
function Block({ b, sign }) {
  return (
    <>
      <div className={cn(s.line, s['line--group'])}>
        <span>
          {sign} <Code code={b.code} /> {b.name}
        </span>
        <Amount value={b.amount} strong />
      </div>
      {b.accounts.map((a) => (
        <div key={a.code}>
          <div className={cn(s.line, s['line--child'])}>
            <span>
              <Code code={a.code} /> {a.name}
            </span>
            <Amount value={a.amount} />
          </div>
          {a.children.map((c) => (
            <div key={c.code} className={cn(s.line, s['line--child'])} style={{ paddingLeft: 52, fontSize: 12 }}>
              <span>
                <Code code={c.code} /> {c.name}
              </span>
              <Amount value={c.amount} />
            </div>
          ))}
        </div>
      ))}
    </>
  )
}
const Total = ({ label, value, final }) => (
  <div className={cn(s.line, final ? s['line--final'] : s['line--total'])}>
    <span>{label}</span>
    <Amount value={value} strong />
  </div>
)

export function IncomeStatementPage() {
  const rp = useReportParams()
  const q = useIncomeStatement(rp.params)
  return (
    <SettingsSection title="Estado de resultados" description="Ingresos, costos y gastos del periodo según los grupos del PUC, nivel por nivel hasta el resultado neto.">
      <div className={s.stack}>
        <AccFilters rp={rp} kind="income-statement" />
        <Load q={q}>
          {(r) => {
            const income = num(r.operatingIncome.amount)
            const margin = (v) => (income ? `${((num(v) / income) * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })} % de los ingresos` : undefined)
            return (
              <>
                <div className={s.tiles}>
                  <Tile i={0} tone="asset" label="Ingresos operacionales" value={r.operatingIncome.amount} />
                  <Tile i={1} label="Utilidad bruta" value={r.grossProfit} hint={margin(r.grossProfit)} />
                  <Tile i={2} label="Utilidad operacional" value={r.operatingProfit} hint={margin(r.operatingProfit)} />
                  <Tile i={3} dark label="Resultado neto" value={r.netResult} hint={margin(r.netResult)} />
                </div>
                <motion.section className={s.sheet} style={{ '--c': '#16a34a' }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { ease: EASE } }}>
                  <header className={s.sheet__head}>
                    <h3>
                      Del {formatDate(r.from)} al {formatDate(r.to)}
                    </h3>
                    <strong>{money(r.netResult)}</strong>
                  </header>
                  <Block b={r.operatingIncome} sign="" />
                  <Block b={r.costOfSales} sign="(−)" />
                  <Total label="Utilidad bruta" value={r.grossProfit} />
                  <Block b={r.adminExpenses} sign="(−)" />
                  <Block b={r.salesExpenses} sign="(−)" />
                  <Total label="Utilidad operacional" value={r.operatingProfit} />
                  <Block b={r.otherIncome} sign="(+)" />
                  <Block b={r.otherExpenses} sign="(−)" />
                  <Total label="Utilidad antes de impuestos" value={r.beforeTax} />
                  <Block b={r.incomeTax} sign="(−)" />
                  <Total label="Resultado neto del periodo" value={r.netResult} final />
                </motion.section>
                <Notice icon={<AlertTriangle size={16} />}>Las ventas no son ganancia: el resultado neto es lo que queda después de costos y gastos. Información de apoyo: la revisa y certifica el contador.</Notice>
              </>
            )
          }}
        </Load>
      </div>
    </SettingsSection>
  )
}
