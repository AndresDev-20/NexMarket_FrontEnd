import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { BookOpen, ChevronRight, ChevronsDownUp, ChevronsUpDown, Landmark, Pencil, Plus, ScrollText, Search } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { Badge, Button, Combobox, EmptyState, Input, Select, Switch, Tooltip } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatDate } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { Notice, SettingsSection } from '../../settings/components/SettingsSection'
import { Segmented } from '../../inventory/components/InvUi'
import { useReportParams } from '../../reports/components/useReportParams'
import { useAuxiliary, useChart, useJournal, useLedger, useThirdParties, useTrialBalance } from '../api/accounting.api'
import { AccFilters, Amount, Balanced, Code, Load, Pager, Tile } from '../components/AccUi'
import { AccountStudio } from '../components/AccountStudio'
import { ACCOUNTING_SECTIONS, CLASS_COLOR, LEVELS, SOURCES, THIRD_TYPES, money, num, thirdText } from '../labels'
import s from '../components/accounting.module.css'

export function AccountingLayout() {
  return (
    <ModuleLayout
      icon={Landmark}
      title="Contabilidad (PUC)"
      description="Plan Único de Cuentas para comerciantes, libros, balance de prueba y estados financieros. Todo sale de los asientos que generan las operaciones del sistema."
      breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Contabilidad' }]}
      sections={ACCOUNTING_SECTIONS.map((x) => ({ to: x.path ? `/contabilidad/${x.path}` : '/contabilidad', label: x.label, icon: x.icon }))}
      layoutId="accounting-pill"
      navLabel="Secciones de contabilidad"
    />
  )
}

/** Ir al libro auxiliar de una cuenta conservando el periodo y la sucursal. */
function useOpenAuxiliary() {
  const navigate = useNavigate()
  const [sp] = useSearchParams()
  return (code) => {
    const next = new URLSearchParams(sp)
    next.set('account', code)
    next.delete('tp')
    navigate(`/contabilidad/auxiliar?${next}`)
  }
}

// ---------------------------------------------------------------------------
// Plan de cuentas (árbol)
// ---------------------------------------------------------------------------
const moved = (a) => num(a.opening) !== 0 || num(a.debit) !== 0 || num(a.credit) !== 0

export function ChartPage() {
  const rp = useReportParams()
  const { can } = useAuth()
  const canPost = can({ permission: 'accounting.post' })
  const openAux = useOpenAuxiliary()
  const q = useChart({ to: rp.params.to, branchId: rp.params.branchId })
  const [search, setSearch] = useState('')
  const [onlyBalance, setOnlyBalance] = useState(false)
  const [open, setOpen] = useState(() => new Set(['1', '2', '3', '4', '5', '6']))
  const [studio, setStudio] = useState(null)

  const tree = useMemo(() => {
    const accounts = q.data?.accounts ?? []
    const byParent = new Map()
    for (const a of accounts) {
      const k = a.parent ?? 'root'
      if (!byParent.has(k)) byParent.set(k, [])
      byParent.get(k).push(a)
    }
    const term = search.trim().toLowerCase()
    const hits = new Set()
    if (term) {
      const byCode = new Map(accounts.map((a) => [a.code, a]))
      for (const a of accounts) {
        if (a.code.startsWith(term) || a.name.toLowerCase().includes(term)) {
          hits.add(a.code)
          let p = a.parent
          while (p) {
            hits.add(`^${p}`)
            p = byCode.get(p)?.parent
          }
        }
      }
    }
    return { byParent, hits, term }
  }, [q.data, search])

  const rows = []
  const walk = (parent, depth) => {
    for (const a of tree.byParent.get(parent) ?? []) {
      if (onlyBalance && !moved(a)) continue
      if (tree.term && !tree.hits.has(a.code) && !tree.hits.has(`^${a.code}`)) continue
      const kids = (tree.byParent.get(a.code) ?? []).filter((k) => !onlyBalance || moved(k))
      const isOpen = tree.term ? true : open.has(a.code)
      rows.push({ a, depth, hasKids: kids.length > 0, isOpen })
      if (isOpen) walk(a.code, depth + 1)
    }
  }
  walk('root', 0)

  const toggle = (code) =>
    setOpen((cur) => {
      const next = new Set(cur)
      if (next.has(code)) next.delete(code)
      else next.add(code)
      return next
    })
  const expandTo = (level) => setOpen(new Set((q.data?.accounts ?? []).filter((a) => a.level < level).map((a) => a.code)))
  const cls = (code) => q.data?.accounts.find((a) => a.code === code)
  const auxCount = (q.data?.accounts ?? []).filter((a) => a.postable).length
  const review = (q.data?.accounts ?? []).filter((a) => a.review).length

  return (
    <SettingsSection title="Plan de cuentas" description="PUC para comerciantes (Decreto 2650 de 1993) en cinco niveles. Solo los auxiliares de 8 dígitos reciben movimientos; toca una cuenta para ver su libro auxiliar.">
      <div className={s.stack}>
        <AccFilters rp={rp} asOf />
        <Load q={q}>
          {() => (
            <>
              <div className={s.tiles}>
                <Tile i={0} tone="asset" label="Activo" value={cls('1')?.closing} />
                <Tile i={1} tone="liability" label="Pasivo" value={cls('2')?.closing} />
                <Tile i={2} tone="equity" label="Patrimonio (cuentas)" value={cls('3')?.closing} hint="Sin el resultado del año en curso" />
                <Tile i={3} dark label="Cuentas auxiliares" value={auxCount} format={(v) => Math.round(v).toLocaleString('es-CO')} hint={`al ${formatDate(rp.params.to)}`} />
              </div>
              {review > 0 && (
                <Notice icon={<Badge size="sm" tone="warning">{review}</Badge>} tone="warning">
                  Hay {review} cuentas del sistema cuya ubicación en el PUC conviene confirmar con el contador (marcadas «Confirmar»). Se pueden mover sin afectar ningún asiento.
                </Notice>
              )}
              <div className={s.toolbar}>
                <Input iconLeft={<Search />} placeholder="Buscar por código o nombre (ej.: 1105, caja, IVA)" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar cuenta" />
                <Switch label="Solo con saldo o movimiento" checked={onlyBalance} onCheckedChange={setOnlyBalance} />
                <Button size="sm" variant="ghost" iconLeft={<ChevronsUpDown />} onClick={() => expandTo(5)}>
                  Expandir
                </Button>
                <Button size="sm" variant="ghost" iconLeft={<ChevronsDownUp />} onClick={() => setOpen(new Set())}>
                  Contraer
                </Button>
              </div>
              <div className={s.tree} role="tree" aria-label="Plan de cuentas">
                <div className={s.tree__head}>
                  <span>Cuenta</span>
                  <span className={s.right}>Saldo</span>
                  <span />
                </div>
                {rows.length === 0 && <EmptyState icon={<Search />} title="Sin cuentas" description="No hay cuentas que coincidan con la búsqueda." />}
                {rows.map(({ a, depth, hasKids, isOpen }, i) => (
                  <motion.div
                    key={a.code}
                    role="treeitem"
                    aria-level={a.level}
                    aria-expanded={hasKids ? isOpen : undefined}
                    className={cn(s.node, a.level === 1 && s['node--l1'], a.level === 2 && s['node--l2'], tree.hits.has(a.code) && s['node--hit'])}
                    style={{ '--c': CLASS_COLOR[a.code[0]] }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: { delay: Math.min(i, 20) * 0.012, ease: EASE } }}
                  >
                    <div className={s.node__main} style={{ paddingLeft: depth * 18 }}>
                      {hasKids ? (
                        <button type="button" className={cn(s.node__toggle, isOpen && s['node__toggle--open'])} onClick={() => toggle(a.code)} aria-label={isOpen ? `Contraer ${a.name}` : `Expandir ${a.name}`}>
                          <ChevronRight size={15} />
                        </button>
                      ) : (
                        <span className={s.node__dot} />
                      )}
                      <Code code={a.code} />
                      <button type="button" className={cn(s.node__link, s.node__name)} onClick={() => openAux(a.code)} title={`Libro auxiliar de ${a.code} ${a.name}`}>
                        {a.name}
                      </button>
                      <span className={s.node__tags}>
                        {a.systemKey && <Badge size="sm" tone="primary">Sistema</Badge>}
                        {a.own && <Badge size="sm">Propia</Badge>}
                        {a.review && <Badge size="sm" tone="warning">Confirmar</Badge>}
                        {a.computed && <Badge size="sm" tone="info">Calculado</Badge>}
                        {!a.isActive && <Badge size="sm" tone="danger">Inactiva</Badge>}
                      </span>
                    </div>
                    <span className={s.right}>
                      <Amount value={a.closing} muted strong={a.level <= 2} />
                    </span>
                    <span className={s.node__actions}>
                      {canPost && a.level === 4 && (
                        <Tooltip content="Crear auxiliar">
                          <button type="button" className={s.iconBtn} onClick={() => setStudio({ parent: a })} aria-label={`Crear auxiliar en ${a.code}`}>
                            <Plus size={16} />
                          </button>
                        </Tooltip>
                      )}
                      {canPost && a.level === 5 && !a.systemKey && (
                        <Tooltip content="Editar auxiliar">
                          <button type="button" className={s.iconBtn} onClick={() => setStudio({ account: a })} aria-label={`Editar ${a.code}`}>
                            <Pencil size={15} />
                          </button>
                        </Tooltip>
                      )}
                    </span>
                  </motion.div>
                ))}
              </div>
            </>
          )}
        </Load>
      </div>
      {studio && <AccountStudio open parent={studio.parent} account={studio.account} onClose={() => setStudio(null)} />}
    </SettingsSection>
  )
}

// ---------------------------------------------------------------------------
// Libro diario
// ---------------------------------------------------------------------------
export function JournalPage() {
  const rp = useReportParams()
  const [term, setTerm] = useState('')
  const [source, setSource] = useState('all')
  const [page, setPage] = useState(1)
  const params = { ...rp.params, q: term.trim() || undefined, sourceType: source === 'all' ? undefined : source, page, pageSize: 20 }
  const q = useJournal(params)
  return (
    <SettingsSection title="Libro diario" description="Todos los asientos del periodo en orden cronológico, con sus cuentas, terceros, débitos y créditos.">
      <div className={s.stack}>
        <AccFilters rp={rp} kind="journal" extra={{ q: params.q, sourceType: params.sourceType }} />
        <div className={s.toolbar}>
          <Input iconLeft={<Search />} placeholder="Buscar por número o descripción" value={term} onChange={(e) => (setTerm(e.target.value), setPage(1))} aria-label="Buscar asiento" />
          <div style={{ minWidth: 220 }}>
            <Select aria-label="Origen" size="sm" value={source} onValueChange={(v) => (setSource(v), setPage(1))} options={[{ value: 'all', label: 'Todos los orígenes' }, ...Object.entries(SOURCES).map(([value, label]) => ({ value, label }))]} />
          </div>
        </div>
        <Load q={q}>
          {(r) => (
            <>
              <div className={s.tiles}>
                <Tile i={0} label="Asientos" value={r.meta.total} format={(v) => Math.round(v).toLocaleString('es-CO')} />
                <Tile i={1} label="Movimiento del periodo" value={r.meta.amount} hint="Suma de débitos (= créditos)" />
                <Tile i={2} label="Desde" text={formatDate(r.meta.from)} />
                <Tile i={3} dark label="Hasta" text={formatDate(r.meta.to)} />
              </div>
              {r.data.length === 0 ? (
                <EmptyState icon={<BookOpen />} title="Sin asientos en el periodo" description="Cambia el periodo, la sucursal o el filtro de origen." />
              ) : (
                <div className={s.entries}>
                  {r.data.map((e, i) => (
                    <motion.article key={e.uuid} className={s.entry} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }}>
                      <header className={s.entry__head}>
                        <span className={s.entry__number}>{e.number}</span>
                        <span>{formatDate(e.date)}</span>
                        <Badge size="sm" tone={e.isReversal ? 'warning' : e.sourceType === 'accounting_note' ? 'info' : 'neutral'}>
                          {e.isReversal ? `Reverso · ${e.source}` : e.source}
                        </Badge>
                        {e.branch && <Badge size="sm">{e.branch}</Badge>}
                        <span className={s.entry__desc}>{e.description}</span>
                        <span className={s.entry__total}>{money(e.total)}</span>
                      </header>
                      <div style={{ overflowX: 'auto' }}>
                        <table className={s.lines}>
                          <tbody>
                            {e.lines.map((l, j) => (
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
                    </motion.article>
                  ))}
                </div>
              )}
              <Pager meta={r.meta} page={page} onPage={setPage} />
            </>
          )}
        </Load>
      </div>
    </SettingsSection>
  )
}

// ---------------------------------------------------------------------------
// Tabla de saldos (mayor y balance de prueba)
// ---------------------------------------------------------------------------
function BalanceTable({ rows, totals, onOpen, indentLevels = false }) {
  return (
    <div className={s.tableWrap}>
      <table className={s.table}>
        <thead>
          <tr>
            <th>Cuenta</th>
            <th className={s.right}>Saldo anterior</th>
            <th className={s.right}>Débitos</th>
            <th className={s.right}>Créditos</th>
            <th className={s.right}>Saldo final</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={5} style={{ textAlign: 'center', padding: 24 }} className={s.muted}>
                Sin movimientos en el periodo.
              </td>
            </tr>
          ) : (
            rows.map((r, i) => (
              <motion.tr
                key={r.code}
                className={cn(s['row--click'], indentLevels && r.level === 1 && s['row--l1'], indentLevels && r.level === 2 && s['row--l2'])}
                onClick={() => onOpen(r.code)}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { delay: Math.min(i, 20) * 0.015 } }}
              >
                <td>
                  <span className={s.indent} style={{ width: indentLevels ? (r.level - 1) * 16 : 0 }} />
                  <Code code={r.code} /> {r.name}
                  {r.computed && (
                    <Badge size="sm" tone="info">
                      Calculado
                    </Badge>
                  )}
                </td>
                <td className={s.right}>
                  <Amount value={r.opening} muted />
                </td>
                <td className={s.right}>
                  <Amount value={r.debit} muted />
                </td>
                <td className={s.right}>
                  <Amount value={r.credit} muted />
                </td>
                <td className={s.right}>
                  <Amount value={r.closing} strong />
                </td>
              </motion.tr>
            ))
          )}
        </tbody>
        {totals && rows.length > 0 && (
          <tfoot>
            <tr>
              <td>Totales</td>
              <td />
              <td className={s.right}>{money(totals.debit)}</td>
              <td className={s.right}>{money(totals.credit)}</td>
              <td className={s.right}>{totals.balanced ? 'Cuadra ✓' : 'NO CUADRA'}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

export function LedgerPage() {
  const rp = useReportParams()
  const openAux = useOpenAuxiliary()
  const q = useLedger(rp.params)
  return (
    <SettingsSection title="Libro mayor y balances" description="Cada cuenta (4 dígitos) con su saldo anterior, los débitos y créditos del periodo y su saldo final. Toca una cuenta para ver su detalle.">
      <div className={s.stack}>
        <AccFilters rp={rp} kind="ledger" />
        <Load q={q}>
          {(r) => (
            <>
              <div className={s.toolbar}>
                <span className={s.muted}>
                  {r.rows.length} cuentas con movimiento · {formatDate(r.from)} – {formatDate(r.to)}
                </span>
                <Balanced ok={r.totals.balanced} />
              </div>
              <BalanceTable rows={r.rows} totals={r.totals} onOpen={openAux} />
            </>
          )}
        </Load>
      </div>
    </SettingsSection>
  )
}

export function TrialBalancePage() {
  const rp = useReportParams()
  const openAux = useOpenAuxiliary()
  const [level, setLevel] = useState(3)
  const [zero, setZero] = useState(false)
  const q = useTrialBalance({ ...rp.params, level, includeZero: zero || undefined })
  return (
    <SettingsSection title="Balance de prueba" description="Saldos de todas las cuentas hasta el nivel elegido. La suma de los débitos siempre es igual a la de los créditos.">
      <div className={s.stack}>
        <AccFilters rp={rp} kind="trial-balance" extra={{ level, includeZero: zero || undefined }}>
          <Segmented label="Nivel" layoutId="acc-level" value={level} onChange={setLevel} options={LEVELS.map((l) => ({ value: l.value, label: l.label }))} />
        </AccFilters>
        <Load q={q}>
          {(r) => (
            <>
              <div className={s.tiles}>
                <Tile i={0} label="Débitos del periodo" value={r.totals.debit} />
                <Tile i={1} label="Créditos del periodo" value={r.totals.credit} />
                <Tile i={2} label="Diferencia" value={num(r.totals.debit) - num(r.totals.credit)} tone={r.totals.balanced ? 'good' : undefined} />
                <Tile i={3} dark label="Estado" text={r.totals.balanced ? 'Cuadra ✓' : 'No cuadra ✕'} />
              </div>
              <div className={s.toolbar}>
                <Switch label="Mostrar cuentas sin movimiento" checked={zero} onCheckedChange={setZero} />
                <Balanced ok={r.totals.balanced} />
              </div>
              <BalanceTable rows={r.rows} totals={r.totals} onOpen={openAux} indentLevels />
            </>
          )}
        </Load>
      </div>
    </SettingsSection>
  )
}

// ---------------------------------------------------------------------------
// Libro auxiliar
// ---------------------------------------------------------------------------
export function AuxiliaryPage() {
  const rp = useReportParams()
  const [sp, setSp] = useSearchParams()
  const account = sp.get('account') ?? ''
  const tp = sp.get('tp') ?? ''
  const [page, setPage] = useState(1)
  const chart = useChart({})
  const parties = useThirdParties(true)
  const [tpType, tpId] = tp ? tp.split(':') : []
  const params = { ...rp.params, account, thirdPartyType: tpType || undefined, thirdPartyId: tpType === 'company' ? undefined : tpId || undefined, page, pageSize: 100 }
  const q = useAuxiliary(params, Boolean(account))
  const set = (k, v) =>
    setSp(
      (cur) => {
        const next = new URLSearchParams(cur)
        if (v) next.set(k, v)
        else next.delete(k)
        return next
      },
      { replace: true }
    )
  const accountOptions = (chart.data?.accounts ?? []).map((a) => ({ value: a.code, label: `${a.code} · ${a.name}` }))
  const partyOptions = [{ value: 'all', label: 'Todos los terceros' }, { value: 'company:', label: 'La empresa' }, ...(parties.data ?? []).map((p) => ({ value: `${p.type}:${p.uuid}`, label: `${p.name}${p.doc ? ` · ${p.doc}` : ''} (${THIRD_TYPES[p.type]})` }))]

  return (
    <SettingsSection title="Libro auxiliar" description="Movimientos de una cuenta (y sus auxiliares) con saldo corrido, por tercero si lo necesitas.">
      <div className={s.stack}>
        <AccFilters rp={rp} kind={account ? 'auxiliary' : undefined} extra={{ account, thirdPartyType: params.thirdPartyType, thirdPartyId: params.thirdPartyId }} />
        <div className={s.formGrid}>
          <Combobox label="Cuenta" placeholder="Elige una cuenta del PUC" searchPlaceholder="Código o nombre…" options={accountOptions} value={account} onValueChange={(v) => (set('account', v), setPage(1))} />
          <Combobox label="Tercero" placeholder="Todos los terceros" searchPlaceholder="Nombre o documento…" options={partyOptions} value={tp || 'all'} onValueChange={(v) => (set('tp', v === 'all' ? '' : v), setPage(1))} />
        </div>
        {!account ? (
          <EmptyState icon={<ScrollText />} title="Elige una cuenta" description="Puedes escoger cualquier nivel: una clase, un grupo, una cuenta o un auxiliar. También puedes llegar aquí tocando una cuenta en el plan, el mayor o el balance." />
        ) : (
          <Load q={q}>
            {(r) => (
              <>
                <div className={s.tiles}>
                  <Tile i={0} label="Saldo anterior" value={r.meta.opening} />
                  <Tile i={1} label="Débitos" value={r.meta.debit} />
                  <Tile i={2} label="Créditos" value={r.meta.credit} />
                  <Tile i={3} dark label="Saldo final" value={r.meta.closing} hint={`${r.meta.account.code} · ${r.meta.account.name} · naturaleza ${r.meta.account.nature === 'debit' ? 'débito' : 'crédito'}`} />
                </div>
                {r.meta.thirdParty && <Notice icon={<Badge size="sm">{THIRD_TYPES[r.meta.thirdParty.type]}</Badge>}>Solo los movimientos de {thirdText(r.meta.thirdParty)}.</Notice>}
                <div className={s.tableWrap}>
                  <table className={s.table}>
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Asiento</th>
                        <th>Detalle</th>
                        <th>Tercero</th>
                        <th className={s.right}>Débito</th>
                        <th className={s.right}>Crédito</th>
                        <th className={s.right}>Saldo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {page === 1 && (
                        <tr className={s['row--l2']}>
                          <td colSpan={6}>Saldo anterior al {formatDate(r.meta.from)}</td>
                          <td className={s.right}>
                            <Amount value={r.meta.opening} strong />
                          </td>
                        </tr>
                      )}
                      {r.data.length === 0 ? (
                        <tr>
                          <td colSpan={7} style={{ textAlign: 'center', padding: 24 }} className={s.muted}>
                            Sin movimientos en el periodo.
                          </td>
                        </tr>
                      ) : (
                        r.data.map((x, i) => (
                          <tr key={`${x.entry}-${i}`}>
                            <td style={{ whiteSpace: 'nowrap' }}>{formatDate(x.date)}</td>
                            <td>
                              <span className={s.entry__number}>{x.number}</span>
                              <span className={s.sub}>{x.source}</span>
                            </td>
                            <td>
                              {x.description}
                              {x.account.code !== r.meta.account.code && (
                                <span className={s.sub}>
                                  <Code code={x.account.code} /> {x.account.name}
                                </span>
                              )}
                            </td>
                            <td>{thirdText(x.thirdParty) || <span className={s.muted}>—</span>}</td>
                            <td className={s.right}>{num(x.debit) > 0 ? <Amount value={x.debit} /> : ''}</td>
                            <td className={s.right}>{num(x.credit) > 0 ? <Amount value={x.credit} /> : ''}</td>
                            <td className={s.right}>
                              <Amount value={x.balance} strong />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {r.data.length > 0 && (
                      <tfoot>
                        <tr>
                          <td colSpan={4}>Totales del periodo y saldo final</td>
                          <td className={s.right}>{money(r.meta.debit)}</td>
                          <td className={s.right}>{money(r.meta.credit)}</td>
                          <td className={s.right}>
                            <Amount value={r.meta.closing} strong />
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
                <Pager meta={r.meta} page={page} onPage={setPage} />
              </>
            )}
          </Load>
        )}
      </div>
    </SettingsSection>
  )
}
