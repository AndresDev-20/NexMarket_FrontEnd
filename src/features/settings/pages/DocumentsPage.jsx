import { useRef, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { AnimatePresence, motion } from 'motion/react'
import { FileText, ImageUp, Info, Printer, Receipt, Save, Trash2 } from 'lucide-react'
import { Button, Card, Field, Switch, toast } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { useAuth } from '../../auth/AuthContext'
import { useDocTemplate, useLogoActions, useSaveTemplate } from '../../documents/api/documents.api'
import { TicketBody, TicketItem, TicketMeta, TicketRow, TicketSection, TicketTotal } from '../../documents/components/Ticket'
import tk from '../../documents/components/ticket.module.css'
import { Segmented } from '../../inventory/components/InvUi'
import { usePolicies } from '../api/settings.api'
import { Notice, SettingsSection } from '../components/SettingsSection'
import { LoadState } from '../components/LoadState'
import styles from './settings.module.css'
import d from './documents.module.css'

const LOGO_MAX = 1024 * 1024

/** Logo de la empresa: aparece en tiquetes y PDF (solo JPG o PNG, máx. 1 MB). */
function LogoCard({ logoUrl, canEdit }) {
  const { upload, remove } = useLogoActions()
  const input = useRef(null)
  const [drag, setDrag] = useState(false)
  const pick = (file) => {
    if (!file) return
    if (!['image/png', 'image/jpeg'].includes(file.type)) return toast.error('El logo debe ser JPG o PNG.')
    if (file.size > LOGO_MAX) return toast.error('El logo pesa más de 1 MB. Redúcelo e intenta de nuevo.')
    upload.mutate(file)
  }
  return (
    <div className={d.logo}>
      <motion.button
        type="button"
        className={cn(d.drop, drag && d['drop--over'])}
        disabled={!canEdit || upload.isPending}
        onClick={() => input.current?.click()}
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
        whileHover={canEdit ? { scale: 1.01 } : undefined}
        aria-label="Elegir el logo de la empresa"
      >
        <AnimatePresence mode="wait" initial={false}>
          {logoUrl ? (
            <motion.img key={logoUrl} src={logoUrl} alt="Logo actual" className={d.drop__img} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }} />
          ) : (
            <motion.span key="empty" className={d.drop__empty} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <ImageUp size={26} />
            </motion.span>
          )}
        </AnimatePresence>
        <span className={d.drop__text}>
          <strong>{upload.isPending ? 'Subiendo…' : logoUrl ? 'Cambiar logo' : canEdit ? 'Arrastra tu logo o haz clic' : 'Sin logo'}</strong>
          <small>JPG o PNG · máximo 1 MB · se imprime en blanco y negro en la tirilla</small>
        </span>
      </motion.button>
      <input ref={input} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ''))} />
      {logoUrl && canEdit && (
        <Button variant="ghost" size="sm" iconLeft={<Trash2 />} loading={remove.isPending} onClick={() => remove.mutate()}>
          Quitar logo
        </Button>
      )}
    </div>
  )
}

function TextArea({ label, hint, max, disabled, field, placeholder }) {
  const len = (field.value ?? '').length
  return (
    <Field label={label} hint={hint} action={<span className={cn(d.counter, len > max * 0.9 && d['counter--warn'])}>{len}/{max}</span>}>
      {({ id, describedBy }) => (
        <textarea id={id} aria-describedby={describedBy} className={d.textarea} rows={3} maxLength={max} disabled={disabled} placeholder={placeholder} value={field.value ?? ''} onChange={field.onChange} onBlur={field.onBlur} />
      )}
    </Field>
  )
}

/** Vista previa en vivo de una tirilla de venta con la plantilla (datos de ejemplo). */
function Preview({ template, paper }) {
  return (
    <div className={d.stage}>
      <div className={d.stage__label}>
        <Printer size={15} /> Vista previa · {paper} mm
      </div>
      <motion.div layout className={d.paper} transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
        <TicketBody template={template} paper={paper} title="Comprobante de venta" number="V-000123" date={new Date()} branch={{ name: 'Centro' }} thanks="¡Gracias por su compra!">
          <TicketMeta
            rows={[
              ['Vendedor', 'Valentina'],
              ['Caja', 'C1 · Valentina'],
              ['Cliente', 'Consumidor final'],
            ]}
          />
          <TicketSection title="Productos">
            <TicketItem name="Linterna LED recargable" code="LIN-001" detail="2 UND × $ 18.900" value="$ 37.800" />
            <TicketItem name="Cuaderno cosido 100 hojas" code="CUA-100" detail="1 UND × $ 4.500" value="$ 4.500" />
          </TicketSection>
          <div className={tk.sums}>
            <TicketRow a="Subtotal" b="$ 35.546" />
            <TicketRow a="IVA" b="$ 6.754" />
          </div>
          <TicketTotal value="$ 42.300" />
          <TicketSection title="Pago">
            <TicketRow a="Efectivo" b="$ 42.300" />
            <TicketRow a="Recibido" b="$ 50.000" />
            <TicketRow a="Cambio" b="$ 7.700" strong />
          </TicketSection>
        </TicketBody>

      </motion.div>
    </div>
  )
}

function TemplateForm({ settings, template, canEdit, canLogo, logoUrl }) {
  const save = useSaveTemplate()
  const { control, handleSubmit, reset, formState } = useForm({
    values: { docPaper: String(settings.docPaper ?? 80), docShowLogo: settings.docShowLogo ?? true, docHeader: settings.docHeader ?? '', docFooter: settings.docFooter ?? '' },
  })
  const [paper, showLogo, header, footer] = useWatch({ control, name: ['docPaper', 'docShowLogo', 'docHeader', 'docFooter'] })
  const live = { ...template, showLogo, header: header?.trim() || null, footer: footer?.trim() || null }
  const onSubmit = (v) =>
    save.mutate({ version: settings.version, docPaper: Number(v.docPaper), docShowLogo: v.docShowLogo, docHeader: v.docHeader.trim() || null, docFooter: v.docFooter.trim() || null })

  return (
    <div className={d.layout}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className={d.form}>
        <Card>
          <div className={styles.stack}>
            <h3 className={d.title}>
              <ImageUp size={17} /> Logo
            </h3>
            <LogoCard logoUrl={logoUrl} canEdit={canLogo} />
            <Controller name="docShowLogo" control={control} render={({ field }) => <Switch label="Mostrar el logo en tiquetes y PDF" checked={field.value} onCheckedChange={field.onChange} disabled={!canEdit} />} />
          </div>
        </Card>
        <Card>
          <div className={styles.stack}>
            <h3 className={d.title}>
              <Receipt size={17} /> Tirilla térmica
            </h3>
            <Controller
              name="docPaper"
              control={control}
              render={({ field }) => (
                <div className={d.paperPick}>
                  <span className={d.paperPick__label}>Ancho del papel</span>
                  <Segmented label="Ancho del papel" layoutId="doc-paper" value={field.value} onChange={(v) => canEdit && field.onChange(v)} options={[{ value: '58', label: '58 mm' }, { value: '80', label: '80 mm' }]} />
                </div>
              )}
            />
            <Notice icon={<Info size={16} />}>Es el ancho por defecto de la empresa. Cada computador puede cambiarlo desde el botón de papel del punto de venta.</Notice>
            <Controller name="docHeader" control={control} render={({ field }) => <TextArea label="Encabezado" hint="Debajo de los datos de la empresa: horario, redes, eslogan." max={300} disabled={!canEdit} field={field} placeholder="Lunes a sábado 8:00 a. m. – 7:00 p. m. · @tutienda" />} />
            <Controller name="docFooter" control={control} render={({ field }) => <TextArea label="Pie de página" hint="Al final de cada documento: política de cambios, garantías, agradecimiento." max={500} disabled={!canEdit} field={field} placeholder="Cambios dentro de los 30 días con este comprobante." />} />
            {canEdit && (
              <div className={styles.actions}>
                <Button variant="secondary" disabled={!formState.isDirty || save.isPending} onClick={() => reset()}>
                  Descartar
                </Button>
                <Button type="submit" iconLeft={<Save />} loading={save.isPending} disabled={!formState.isDirty}>
                  Guardar plantilla
                </Button>
              </div>
            )}
          </div>
        </Card>
      </form>
      <aside className={d.aside}>
        <Preview template={live} paper={Number(paper)} />
        <Notice icon={<FileText size={16} />}>Los PDF tamaño carta usan el mismo logo, encabezado y pie. Todos los documentos dicen que son internos y que no son factura electrónica.</Notice>
      </aside>
    </div>
  )
}

export function DocumentsPage() {
  const query = usePolicies()
  const template = useDocTemplate()
  const { can } = useAuth()
  const company = template.data
  return (
    <SettingsSection title="Documentos" description="Logo, papel, encabezado y pie de tiquetes y PDF: comprobantes de venta, recibos de abono, devoluciones, compras, traslados, gastos y cierres de caja.">
      <LoadState query={query.isLoading || query.isError ? query : template} />
      {query.data && company && (
        <TemplateForm settings={query.data} template={company} canEdit={can({ permission: 'settings.manage' })} canLogo={can({ permission: 'company.edit' })} logoUrl={company.logoUrl} key={query.data.version} />
      )}
    </SettingsSection>
  )
}
