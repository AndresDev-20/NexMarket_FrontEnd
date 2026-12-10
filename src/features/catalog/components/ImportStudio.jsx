import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ArrowLeft, Boxes, CheckCircle2, CircleAlert, Download, FileSpreadsheet, FolderPlus, History, RotateCcw, Tag, UploadCloud, Warehouse, XCircle } from 'lucide-react'
import { Badge, Button, ProgressRing, Select, Spinner, StudioDialog, StudioPreview, StudioSection, StudioSpacer, StudioTiles } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatDateTime, formatMoney, formatNumber } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { Segmented } from '../../inventory/components/InvUi'
import { TEMPLATE_URL, useImport, useImportActions, useImports } from '../api/bulk.api'
import s from './ImportStudio.module.css'

const STEPS = [
  { key: 'archivo', label: 'Archivo', hint: 'Plantilla de Excel', icon: FileSpreadsheet },
  { key: 'revision', label: 'Revisión', hint: 'Errores y resumen', icon: CircleAlert },
  { key: 'carga', label: 'Carga', hint: 'Avance y resultado', icon: UploadCloud },
]
const MAX_BYTES = 10 * 1024 * 1024
const STATUS = {
  validated: { label: 'Lista para importar', tone: 'info' },
  invalid: { label: 'Con errores', tone: 'danger' },
  running: { label: 'Importando', tone: 'warning' },
  completed: { label: 'Terminada', tone: 'success' },
  failed: { label: 'Se detuvo', tone: 'danger' },
}

/** Lista corta de nombres con «y N más». */
function NameChips({ names, icon }) {
  const shown = names.slice(0, 10)
  return (
    <div className={s.chips}>
      {shown.map((n) => (
        <span key={n} className={s.chip}>
          {icon}
          {n}
        </span>
      ))}
      {names.length > shown.length && <span className={cn(s.chip, s['chip--more'])}>y {formatNumber(names.length - shown.length)} más</span>}
    </div>
  )
}

/** Errores y avisos con fila y columna de Excel. */
function Issues({ issues, counts }) {
  const [level, setLevel] = useState(counts.errors ? 'error' : 'warning')
  const rows = issues.filter((x) => x.level === level)
  return (
    <div className={s.issues}>
      {counts.errors > 0 && counts.warnings > 0 && (
        <Segmented
          label="Tipo"
          layoutId="import-issues"
          value={level}
          onChange={setLevel}
          options={[
            { value: 'error', label: 'Errores', count: counts.errors },
            { value: 'warning', label: 'Avisos', count: counts.warnings },
          ]}
        />
      )}
      <ul className={s.issues__list} aria-label={level === 'error' ? 'Errores del archivo' : 'Avisos del archivo'}>
        {rows.map((x, i) => (
          <li key={`${x.row}-${x.field}-${i}`} className={cn(s.issue, s[`issue--${x.level}`])}>
            <span className={s.issue__cell}>
              <strong className="nx-num">
                {x.column ?? '—'}
                {x.row}
              </strong>
              <small>Fila {formatNumber(x.row)}</small>
            </span>
            <span className={s.issue__text}>
              <small>{x.label}</small>
              {x.message}
            </span>
          </li>
        ))}
      </ul>
      {issues.length >= 1000 && <p className={s.muted}>Se muestran los primeros 1.000; corrígelos y vuelve a subir el archivo para ver el resto.</p>}
    </div>
  )
}

/**
 * Importación masiva de productos (F18): sube la plantilla, revisa errores por fila y columna, confirma y sigue el avance.
 * La carga corre en el servidor: se puede cerrar la ventana y volver (el historial muestra la que está en curso).
 */
export function ImportStudio({ open, onOpenChange }) {
  const { branch, branches, can } = useAuth()
  const { preview, confirm, refreshCatalog } = useImportActions()
  const history = useImports({ enabled: open })
  const [step, setStep] = useState('archivo')
  const [dir, setDir] = useState(1)
  const [job, setJob] = useState(null)
  const [fileError, setFileError] = useState(null)
  const [drag, setDrag] = useState(false)
  const [branchId, setBranchId] = useState(branch?.uuid ?? branches[0]?.uuid)
  const [key, setKey] = useState(() => crypto.randomUUID())
  const inputRef = useRef(null)
  const live = useImport(step === 'carga' ? job?.uuid : null)
  const current = live.data ?? job
  const summary = current?.summary
  const refreshed = useRef(false)

  // Al terminar, el catálogo, las categorías, las marcas y las existencias cambiaron
  useEffect(() => {
    if (current?.status === 'completed' && !refreshed.current) {
      refreshed.current = true
      refreshCatalog()
    }
  }, [current?.status, refreshCatalog])

  const move = (target) => {
    setDir(STEPS.findIndex((x) => x.key === target) >= STEPS.findIndex((x) => x.key === step) ? 1 : -1)
    setStep(target)
  }
  const pick = async (file) => {
    if (!file) return
    setFileError(null)
    if (!/\.xlsx$/i.test(file.name)) return setFileError('El archivo debe ser de Excel (.xlsx): usa la plantilla de NexMarket.')
    if (file.size > MAX_BYTES) return setFileError('El archivo pesa más de 10 MB: divídelo en varios archivos.')
    try {
      const j = await preview.mutateAsync(file)
      setJob(j)
      setKey(crypto.randomUUID())
      move('revision')
    } catch (err) {
      setFileError(toApiError(err).message)
    }
    return undefined
  }
  const start = async () => {
    try {
      const j = await confirm.mutateAsync({ uuid: job.uuid, idempotencyKey: key, branchId: summary?.withStock ? branchId : undefined })
      setJob(j)
      refreshed.current = false
      move('carga')
    } catch {
      // el aviso del error ya se mostró
    }
  }
  const retry = async () => {
    const k = crypto.randomUUID()
    setKey(k)
    try {
      const j = await confirm.mutateAsync({ uuid: current.uuid, idempotencyKey: k, branchId: current.branch?.uuid ?? (summary?.withStock ? branchId : undefined) })
      setJob(j)
    } catch {
      // el aviso del error ya se mostró
    }
  }
  const resume = (j) => {
    setJob(j)
    refreshed.current = j.status === 'completed'
    move(j.status === 'validated' || j.status === 'invalid' ? 'revision' : 'carga')
  }

  const status = current ? STATUS[current.status] : null
  const needsStockPermission = summary?.withStock > 0 && !can({ permission: 'inventory.adjust' })
  const recent = useMemo(() => (history.data ?? []).slice(0, 5), [history.data])

  const content = {
    archivo: (
      <div className={s.stack}>
        <StudioSection icon={<Download size={18} />} title="1. Descarga la plantilla" text="Una fila por producto. Lo obligatorio va en amarillo: nombre, categoría y precio por unidad.">
          <Button variant="secondary" iconLeft={<FileSpreadsheet />} onClick={() => Object.assign(document.createElement('a'), { href: TEMPLATE_URL, download: 'NexMarket-Plantilla-Productos.xlsx' }).click()}>
            Descargar plantilla de Excel
          </Button>
        </StudioSection>
        <StudioSection icon={<UploadCloud size={18} />} title="2. Sube el archivo lleno" text="Revisamos todo el archivo antes de guardar: si algo está mal te decimos la fila y la columna, y no se guarda nada.">
          <button
            type="button"
            className={cn(s.drop, drag && s['drop--over'], preview.isPending && s['drop--busy'])}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              pick(e.dataTransfer.files?.[0])
            }}
            disabled={preview.isPending}
          >
            <span className={s.drop__icon}>{preview.isPending ? <Spinner size={26} /> : <FileSpreadsheet size={28} />}</span>
            <span className={s.drop__text}>
              <strong>{preview.isPending ? 'Revisando el archivo…' : 'Arrastra aquí tu archivo o haz clic para elegirlo'}</strong>
              <small>{preview.isPending ? 'Con miles de productos puede tardar unos segundos.' : 'Excel (.xlsx) de máximo 10 MB · hasta 20.000 productos'}</small>
            </span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              pick(f)
            }}
          />
          <AnimatePresence>
            {fileError && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <Notice icon={<XCircle size={18} />} tone="danger">
                  {fileError}
                </Notice>
              </motion.div>
            )}
          </AnimatePresence>
        </StudioSection>
        {recent.length > 0 && (
          <StudioSection icon={<History size={18} />} title="Importaciones recientes">
            <ul className={s.history}>
              {recent.map((j) => (
                <li key={j.uuid}>
                  <button type="button" className={s.history__item} onClick={() => resume(j)}>
                    <FileSpreadsheet size={18} />
                    <span className={s.history__text}>
                      <strong>{j.fileName}</strong>
                      <small>
                        {formatDateTime(j.createdAt)}
                        {j.createdBy && ` · ${j.createdBy}`} · {formatNumber(j.rowsTotal)} filas
                      </small>
                    </span>
                    <Badge size="sm" tone={STATUS[j.status]?.tone} dot={j.status === 'running'}>
                      {j.status === 'running' ? `${j.progressPct} %` : STATUS[j.status]?.label}
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          </StudioSection>
        )}
      </div>
    ),
    revision: current && (
      <div className={s.stack}>
        {current.status === 'invalid' ? (
          <>
            <Notice icon={<XCircle size={18} />} tone="danger">
              <strong>
                {formatNumber(current.counts.errors)} {current.counts.errors === 1 ? 'error' : 'errores'} en {current.fileName}.
              </strong>{' '}
              No se guardó nada: corrígelos en Excel (la celda está en la primera columna) y vuelve a subir el archivo.
            </Notice>
            <Issues issues={current.issues} counts={current.counts} />
          </>
        ) : (
          <>
            <StudioTiles
              items={[
                { key: 'p', label: 'Productos nuevos', value: formatNumber(summary.products), icon: <Boxes size={16} /> },
                { key: 's', label: 'Con existencias', value: formatNumber(summary.withStock), icon: <Warehouse size={16} />, hint: `${formatNumber(Number(summary.units))} unidades` },
                { key: 'v', label: 'Inventario al costo', value: formatMoney(summary.inventoryValue), hint: 'Entra como carga inicial' },
                { key: 'c', label: 'Códigos que se generan', value: formatNumber(summary.generatedBarcodes), hint: 'Para los que no traen código' },
              ]}
            />
            {summary.categoriesToCreate.length > 0 && (
              <StudioSection icon={<FolderPlus size={18} />} title={summary.categoriesToCreate.length === 1 ? '1 categoría nueva' : `${formatNumber(summary.categoriesToCreate.length)} categorías nuevas`} text="No existen todavía: se crean con el nombre como está en el archivo.">
                <NameChips names={summary.categoriesToCreate} />
              </StudioSection>
            )}
            {summary.brandsToCreate.length > 0 && (
              <StudioSection icon={<Tag size={18} />} title={summary.brandsToCreate.length === 1 ? '1 marca nueva' : `${formatNumber(summary.brandsToCreate.length)} marcas nuevas`}>
                <NameChips names={summary.brandsToCreate} />
              </StudioSection>
            )}
            {summary.withStock > 0 && (
              <StudioSection icon={<Warehouse size={18} />} title="Existencias iniciales" text="Entran como carga inicial al costo de cada producto, con su asiento contable.">
                {branches.length > 1 && <Select label="Sucursal donde entran" options={branches.map((b) => ({ value: b.uuid, label: b.name }))} value={branchId} onValueChange={setBranchId} />}
                {needsStockPermission && (
                  <Notice icon={<AlertTriangle size={18} />} tone="warning">
                    El archivo trae existencias y tu rol no puede registrar inventario. Pide a un administrador que lo importe, o quita las columnas de existencias.
                  </Notice>
                )}
              </StudioSection>
            )}
            {current.counts.warnings > 0 && (
              <StudioSection icon={<AlertTriangle size={18} />} title={`${formatNumber(current.counts.warnings)} avisos`} text="No impiden importar, pero vale la pena revisarlos.">
                <Issues issues={current.issues} counts={current.counts} />
              </StudioSection>
            )}
          </>
        )}
      </div>
    ),
    carga: current && (
      <div className={s.stack}>
        <div className={s.progress}>
          <ProgressRing value={current.status === 'completed' ? 100 : current.progressPct} size={148} stroke={12}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={current.status} className={s.progress__center} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={{ duration: 0.25, ease: EASE }}>
                {current.status === 'completed' ? (
                  <CheckCircle2 size={40} className={s.ok} />
                ) : current.status === 'failed' ? (
                  <XCircle size={40} className={s.bad} />
                ) : (
                  <>
                    <strong className="nx-num">{current.progressPct}%</strong>
                    <small>importado</small>
                  </>
                )}
              </motion.span>
            </AnimatePresence>
          </ProgressRing>
          <div className={s.progress__text}>
            <strong>{current.status === 'completed' ? '¡Listo! Tus productos ya están en el catálogo.' : current.status === 'failed' ? 'La importación se detuvo' : 'Importando productos…'}</strong>
            <span className="nx-num">
              {formatNumber(current.rowsDone)} de {formatNumber(current.rowsTotal)} filas guardadas
            </span>
            {current.status === 'running' && <small>Puedes cerrar esta ventana: la importación sigue en el servidor y la ves en «Importaciones recientes».</small>}
          </div>
        </div>
        {current.status === 'failed' && (
          <Notice icon={<AlertTriangle size={18} />} tone="danger">
            {current.errorMessage} Lo ya guardado se conserva; al reintentar sigue desde la fila {formatNumber(current.rowsDone + 1)}.
          </Notice>
        )}
        {current.result && (
          <StudioTiles
            items={[
              { key: 'p', label: 'Productos creados', value: formatNumber(current.result.products), icon: <Boxes size={16} /> },
              { key: 'u', label: 'Unidades en inventario', value: formatNumber(Number(current.result.units)), icon: <Warehouse size={16} /> },
              { key: 'v', label: 'Valor al costo', value: formatMoney(current.result.inventoryValue) },
              { key: 'a', label: 'Cargas iniciales', value: formatNumber(current.result.adjustments.length), hint: current.result.adjustments.slice(0, 3).join(' · ') + (current.result.adjustments.length > 3 ? '…' : '') },
            ]}
          />
        )}
      </div>
    ),
  }

  const footer =
    step === 'archivo' ? (
      <>
        <StudioSpacer />
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Cerrar
        </Button>
      </>
    ) : step === 'revision' ? (
      <>
        <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => move('archivo')}>
          {current?.status === 'invalid' ? 'Subir el archivo corregido' : 'Otro archivo'}
        </Button>
        <StudioSpacer />
        {current?.status === 'validated' && (
          <Button iconLeft={<UploadCloud />} loading={confirm.isPending} disabled={needsStockPermission} onClick={start}>
            Importar {formatNumber(summary.products)} productos
          </Button>
        )}
      </>
    ) : (
      <>
        {current?.status === 'failed' && (
          <Button variant="secondary" iconLeft={<RotateCcw />} loading={confirm.isPending} onClick={retry}>
            Reintentar
          </Button>
        )}
        <StudioSpacer />
        <Button variant={current?.status === 'completed' ? 'primary' : 'secondary'} onClick={() => onOpenChange(false)}>
          {current?.status === 'completed' ? 'Ver productos' : 'Cerrar'}
        </Button>
      </>
    )

  return (
    <StudioDialog
      open={open}
      onOpenChange={onOpenChange}
      kicker="Importar productos"
      kickerIcon={<UploadCloud size={16} />}
      preview={
        <StudioPreview
          media={<FileSpreadsheet size={28} />}
          mediaStyle={{ background: 'linear-gradient(135deg, #16a34a, #0b7a3a)', color: '#fff' }}
          title={current?.fileName}
          placeholder="Tu archivo de Excel"
          subtitle={current ? `${formatNumber(current.rowsTotal)} filas con datos` : 'Plantilla de NexMarket'}
          highlight={status ? { label: current.status === 'running' ? 'Avance' : 'Productos en el archivo', value: current.status === 'running' ? `${current.progressPct} %` : formatNumber(summary?.products ?? current.rowsTotal), badge: status.label, tone: { info: 'info', danger: 'loss', warning: 'ok', success: 'good' }[status.tone] } : undefined}
        />
      }
      steps={STEPS}
      step={step}
      onStepChange={(k) => (k === 'archivo' || current) && (k !== 'carga' || ['running', 'completed', 'failed'].includes(current?.status)) && move(k)}
      wizard
      done={new Set(step === 'carga' ? ['archivo', 'revision'] : step === 'revision' ? ['archivo'] : [])}
      direction={dir}
      title={step === 'archivo' ? 'Carga tu catálogo desde Excel' : step === 'revision' ? (current?.status === 'invalid' ? 'Hay que corregir el archivo' : 'Revisa antes de importar') : 'Importación'}
      description={step === 'archivo' ? 'Solo crea productos nuevos; los que ya existen no se tocan.' : undefined}
      asideNote="Cada lote queda registrado en la auditoría."
      footer={footer}
    >
      {content[step]}
    </StudioDialog>
  )
}
