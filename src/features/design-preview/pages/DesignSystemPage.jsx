import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { BadgeDollarSign, Boxes, Download, FlaskConical, Inbox, Plus, Receipt, Settings2, Sparkles, Trash2, TrendingUp } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  ChartCard,
  Checkbox,
  Combobox,
  ConfirmDialog,
  DataTable,
  StudioDialog,
  StudioPreview,
  StudioSection,
  StudioSpacer,
  EmptyState,
  ErrorState,
  Input,
  KpiCard,
  Modal,
  MoneyInput,
  PageHeader,
  PinInput,
  ProgressBar,
  ProgressRing,
  Select,
  Skeleton,
  SkeletonText,
  Switch,
  Tabs,
  Tooltip,
  TrendChart,
  toast,
} from '../../../design-system'
import { staggerContainer } from '../../../design-system/motion'
import { formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { SupervisorAuthorizationDialog } from '../../access/components/SupervisorAuthorizationDialog'
import styles from './DesignSystemPage.module.css'

// ⚠️ DATOS DE EJEMPLO: solo para revisar visualmente los componentes. No representan ningún negocio.
const SAMPLE_PRODUCTS = [
  ['LIN-001', 'Linterna LED recargable', 'Linternas y radios', '59500', 18],
  ['RAD-014', 'Radio AM/FM portátil', 'Linternas y radios', '42000', 7],
  ['CUA-100', 'Cuaderno cosido 100 hojas', 'Papelería', '4500', 240],
  ['JUG-033', 'Carro a control remoto', 'Juguetería', '89900', 3],
  ['HER-210', 'Juego de destornilladores x6', 'Herramientas', '23900', 31],
  ['BIS-077', 'Aretes de acero quirúrgico', 'Bisutería', '12000', 0],
  ['HOG-402', 'Juego de vasos x6', 'Hogar', '28500', 14],
  ['ELE-511', 'Cable USB-C 1 m', 'Electrónica', '9900', 85],
  ['PAP-019', 'Caja de colores x24', 'Papelería', '15800', 46],
  ['TEM-008', 'Instalación navideña 100 luces', 'Temporada', '34900', 22],
  ['HER-118', 'Martillo de uña 16 oz', 'Herramientas', '21000', 9],
  ['JUG-090', 'Rompecabezas 500 piezas', 'Juguetería', '27500', 12],
].map(([sku, name, category, price, stock]) => ({ sku, name, category, price, stock }))

const SAMPLE_TREND = Array.from({ length: 14 }, (_, i) => ({
  label: `${i + 7}/11`,
  ventas: 1_200_000 + Math.round(Math.sin(i / 2) * 380_000 + i * 45_000),
  anterior: 1_050_000 + Math.round(Math.cos(i / 3) * 260_000 + i * 20_000),
}))

const SWATCHES = [
  ['--nx-night-950', 'Noche 950'],
  ['--nx-night-800', 'Noche 800'],
  ['--nx-blue-700', 'Azul 700'],
  ['--nx-blue-600', 'Azul 600 · primario'],
  ['--nx-blue-300', 'Azul 300 · acento'],
  ['--nx-silver-100', 'Plata 100'],
  ['--nx-silver-300', 'Plata 300'],
  ['--nx-silver-700', 'Plata 700'],
  ['--nx-success', 'Éxito'],
  ['--nx-warning', 'Advertencia'],
  ['--nx-danger', 'Peligro'],
  ['--nx-info', 'Información'],
]

function Section({ title, description, children }) {
  return (
    <Card title={title} description={description} animated>
      {children}
    </Card>
  )
}

export function DesignSystemPage() {
  const [money, setMoney] = useState('1250000')
  const [select, setSelect] = useState('efectivo')
  const [combo, setCombo] = useState('')
  const [modal, setModal] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [demoStep, setDemoStep] = useState('uno')
  const [confirm, setConfirm] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [loadingTable, setLoadingTable] = useState(false)
  const [pin, setPin] = useState('')
  const [authorizing, setAuthorizing] = useState(false)
  const { company } = useAuth()

  const columns = useMemo(
    () => [
      { accessorKey: 'sku', header: 'SKU', cell: ({ getValue }) => <code className={styles.code}>{getValue()}</code> },
      { accessorKey: 'name', header: 'Producto' },
      { accessorKey: 'category', header: 'Categoría', cell: ({ getValue }) => <Badge size="sm">{getValue()}</Badge> },
      { id: 'price', header: 'Precio', sortFn: 'basic', accessorFn: (r) => Number(r.price), cell: ({ getValue }) => formatMoney(getValue()), meta: { align: 'right', numeric: true } },
      {
        accessorKey: 'stock',
        header: 'Stock',
        meta: { align: 'right', numeric: true },
        cell: ({ getValue }) => {
          const v = getValue()
          return <Badge size="sm" tone={v === 0 ? 'danger' : v < 10 ? 'warning' : 'success'}>{v === 0 ? 'Agotado' : v}</Badge>
        },
      },
    ],
    [],
  )

  const productOptions = SAMPLE_PRODUCTS.map((p) => ({ value: p.sku, label: p.name, description: `${p.sku} · ${p.category}` }))

  return (
    <>
      <PageHeader
        title="Sistema de diseño"
        description="Componentes base de NexMarket con sus estados y animaciones. Los datos de esta página son de ejemplo."
        breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Sistema de diseño' }]}
        actions={<Badge tone="warning" icon={<FlaskConical />}>Datos de ejemplo</Badge>}
      />

      <motion.div className={styles.stack} variants={staggerContainer(0.06)} initial="initial" animate="animate">
        <Section title="Color" description="Tokens de marca Nexoon (tokens.css)">
          <div className={styles.swatches}>
            {SWATCHES.map(([token, name]) => (
              <div key={token} className={styles.swatch}>
                <span className={styles.swatch__chip} style={{ background: `var(${token})` }} />
                <strong>{name}</strong>
                <code>{token}</code>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Tipografía" description="Inter para la interfaz · Montserrat para marca y títulos">
          <div className={styles.type}>
            <span className={styles.type__display}>Todo tu negocio en un solo lugar</span>
            <span style={{ fontSize: 'var(--nx-text-xl)', fontWeight: 600 }}>Título de sección · 24</span>
            <span style={{ fontSize: 'var(--nx-text-md)' }}>Texto de lectura · 16 — las cifras usan números tabulares: {formatMoney('1250000')}</span>
            <span style={{ fontSize: 'var(--nx-text-sm)', color: 'var(--nx-text-muted)' }}>Texto de interfaz · 14</span>
            <span style={{ fontSize: 'var(--nx-text-xs)', color: 'var(--nx-text-subtle)' }}>Texto auxiliar · 12</span>
          </div>
        </Section>

        <Section title="Botones" description="Variantes, tamaños, íconos y estado de carga">
          <div className={styles.row}>
            <Button iconLeft={<Plus />}>Nuevo producto</Button>
            <Button variant="secondary" iconLeft={<Download />}>
              Exportar
            </Button>
            <Button variant="subtle">Sutil</Button>
            <Button variant="ghost">Fantasma</Button>
            <Button variant="danger" iconLeft={<Trash2 />}>
              Anular
            </Button>
            <Button loading>Guardando</Button>
            <Button disabled>Deshabilitado</Button>
            <Tooltip content="Configuración">
              <Button variant="secondary" iconOnly aria-label="Configuración">
                <Settings2 />
              </Button>
            </Tooltip>
          </div>
          <div className={styles.row} style={{ marginTop: 16 }}>
            <Button size="sm">Pequeño</Button>
            <Button size="md">Mediano</Button>
            <Button size="lg">Grande</Button>
          </div>
        </Section>

        <Section title="Formularios" description="Validación en línea y mensajes claros en español">
          <div className={styles.formGrid}>
            <Input label="Nombre del producto" placeholder="Ej. Linterna LED recargable" hint="Así aparecerá en el comprobante." />
            <Input label="Código de barras" defaultValue="770123" error="El código de barras ya existe en otro producto." />
            <MoneyInput label="Precio de venta" value={money} onValueChange={setMoney} hint={`Valor enviado al API: "${money}"`} />
            <Select
              label="Medio de pago"
              value={select}
              onValueChange={setSelect}
              options={[
                { value: 'efectivo', label: 'Efectivo' },
                { value: 'transferencia', label: 'Transferencia', description: 'Nequi, Daviplata, bancos' },
                { value: 'tarjeta', label: 'Tarjeta débito/crédito' },
                { value: 'credito', label: 'Crédito (cartera)', disabled: true },
              ]}
            />
            <Combobox label="Producto" options={productOptions} value={combo} onValueChange={setCombo} placeholder="Busca por nombre o SKU" />
            <Input label="Contraseña" type="password" defaultValue="Secreta123" />
          </div>
          <div className={styles.row} style={{ marginTop: 20, gap: 32 }}>
            <Checkbox label="Permitir venta sin stock" description="Solo si la política de la empresa lo permite" />
            <Checkbox label="Incluye IVA" defaultChecked />
            <Switch label="Producto activo" defaultChecked />
            <Switch label="Imprimir comprobante" />
          </div>
        </Section>

        <Section title="Estados y etiquetas">
          <div className={styles.row}>
            <Badge>Borrador</Badge>
            <Badge tone="primary">Aprobada</Badge>
            <Badge tone="success" dot>
              Recibida
            </Badge>
            <Badge tone="warning" dot pulse>
              Caja abierta
            </Badge>
            <Badge tone="danger">Anulada</Badge>
            <Badge tone="info">En tránsito</Badge>
          </div>
          <div className={styles.progressRow}>
            <ProgressBar value={72} label="Recepción de la orden OC-000123" showValue />
            <ProgressBar value={35} label="Toma física" showValue tone="warning" />
            <ProgressRing value={64} size={96}>
              <strong className="nx-num">64 %</strong>
            </ProgressRing>
          </div>
        </Section>

        <Section title="Indicadores (KPI)" description="Contadores animados · variación vs periodo equivalente">
          <motion.div className={styles.kpis} variants={staggerContainer(0.06)} initial="initial" animate="animate">
            <KpiCard label="Ventas (ejemplo)" value={4580000} format={(n) => formatMoney(n)} icon={<BadgeDollarSign />} delta={{ value: 12.4, label: 'vs 1–20 oct' }} />
            <KpiCard label="Utilidad bruta (ejemplo)" value={1374000} format={(n) => formatMoney(n)} icon={<TrendingUp />} tone="success" delta={{ value: -3.1, label: 'vs 1–20 oct' }} />
            <KpiCard label="Gastos (ejemplo)" value={612000} format={(n) => formatMoney(n)} icon={<Receipt />} tone="warning" delta={{ value: 4.2, label: 'vs 1–20 oct', positiveIsGood: false }} />
            <KpiCard label="Sin datos" value={null} icon={<Boxes />} tone="info" hint="Así se ve un indicador pendiente" pendingBadge="Pronto" />
          </motion.div>
        </Section>

        <ChartCard title="Gráfico de tendencia (ejemplo)" description="Ventas diarias vs periodo equivalente anterior" height={300}>
          <TrendChart
            data={SAMPLE_TREND}
            series={[
              { key: 'ventas', name: 'Este periodo' },
              { key: 'anterior', name: 'Periodo anterior' },
            ]}
            formatValue={(v) => formatMoney(v)}
            formatAxis={(v) => `$${Math.round(v / 1000)}k`}
          />
        </ChartCard>

        <Section title="Tabla de datos" description="Orden, búsqueda, paginación, selección, carga y vacío">
          <div className={styles.row} style={{ marginBottom: 16 }}>
            <Switch label="Simular carga" checked={loadingTable} onCheckedChange={setLoadingTable} />
          </div>
          <DataTable
            columns={columns}
            data={SAMPLE_PRODUCTS}
            loading={loadingTable}
            selectable
            pageSize={6}
            getRowId={(r) => r.sku}
            searchPlaceholder="Buscar por nombre, SKU o categoría…"
            aria-label="Productos de ejemplo"
            toolbar={
              <Button size="sm" variant="secondary" iconLeft={<Download />}>
                Exportar
              </Button>
            }
          />
        </Section>

        <Section title="Pestañas">
          <Tabs
            aria-label="Ejemplo de pestañas"
            items={[
              { value: 'general', label: 'General', content: <SkeletonText lines={3} /> },
              { value: 'precios', label: 'Precios', content: <p>Listas de precios, mayorista y por unidad de empaque.</p> },
              { value: 'stock', label: 'Inventario', content: <p>Existencias, mínimos y máximos por sucursal.</p> },
            ]}
          />
        </Section>

        <Section title="Diálogos y notificaciones">
          <div className={styles.row}>
            <Button variant="secondary" onClick={() => setModal(true)}>
              Abrir modal
            </Button>
            <Button variant="secondary" onClick={() => setDrawer(true)}>
              Abrir panel lateral
            </Button>
            <Button variant="danger" onClick={() => setConfirm(true)}>
              Confirmación con motivo
            </Button>
            <Button variant="subtle" onClick={() => toast.success('Producto guardado', { description: 'Linterna LED recargable · LIN-001' })}>
              Toast de éxito
            </Button>
            <Button variant="ghost" onClick={() => toast.error('Stock insuficiente', { description: 'Solo quedan 3 unidades en la sucursal Principal.' })}>
              Toast de error
            </Button>
          </div>
        </Section>

        <Section title="Autorización de supervisor (F4)" description="PIN de 6 dígitos y diálogo que usará el POS cuando una operación supere el límite del cajero">
          <div className={styles.row}>
            <PinInput label="PIN" value={pin} onChange={setPin} hint={pin.length === 6 ? 'PIN completo' : 'Escribe o pega 6 dígitos'} />
            <Tooltip content={company ? null : 'Necesita una empresa activa: entra a una empresa como soporte para probarlo'}>
              <span>
                <Button variant="secondary" onClick={() => setAuthorizing(true)} disabled={!company}>
                  Probar autorización de descuento
                </Button>
              </span>
            </Tooltip>
          </div>
        </Section>

        <div className={styles.twoCols}>
          <Section title="Estado vacío">
            <EmptyState compact icon={<Inbox />} title="Aún no hay proveedores" description="Crea tu primer proveedor para registrar compras." action={<Button size="sm" iconLeft={<Plus />}>Nuevo proveedor</Button>} />
          </Section>
          <Section title="Estado de error">
            <ErrorState compact message="El servidor no respondió a tiempo." requestId="0d0c3b23-4741-4b7d" onRetry={() => toast.info('Reintentando…')} />
          </Section>
        </div>

        <Section title="Carga (skeleton)">
          <div className={styles.skeletons}>
            <Skeleton circle width={44} />
            <div style={{ flex: 1 }}>
              <SkeletonText lines={3} />
            </div>
          </div>
        </Section>
      </motion.div>

      <Modal
        open={modal}
        onOpenChange={setModal}
        title="Nueva categoría"
        description="Las categorías organizan el catálogo y los reportes."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(false)}>
              Cancelar
            </Button>
            <Button onClick={() => setModal(false)}>Guardar</Button>
          </>
        }
      >
        <div className={styles.formGrid} style={{ gridTemplateColumns: '1fr' }}>
          <Input label="Nombre" placeholder="Ej. Juguetería" />
          <Input label="Descripción" placeholder="Opcional" />
        </div>
      </Modal>

      <StudioDialog
        open={drawer}
        onOpenChange={setDrawer}
        kicker="Ventana de formulario"
        kickerIcon={<Sparkles size={16} />}
        preview={<StudioPreview media="NX" mediaStyle={{ background: 'var(--nx-grad-brand)', color: '#fff', fontWeight: 700, fontSize: 22 }} title="Vista previa en vivo" placeholder="" subtitle="Lo que escribes se refleja aquí" highlight={{ label: 'Total', value: '$ 1.250.000', badge: 'Margen 32 %', tone: 'good' }} chips={[{ key: 'a', label: 'Caja × 12' }, { key: 'b', label: '160 en existencia', accent: true }]} />}
        steps={[{ key: 'uno', label: 'Datos', hint: 'Lo básico' }, { key: 'dos', label: 'Detalles', hint: 'Opcional' }]}
        step={demoStep}
        onStepChange={setDemoStep}
        wizard
        done={new Set(demoStep === 'dos' ? ['uno'] : [])}
        title={demoStep === 'uno' ? 'Datos' : 'Detalles'}
        description="Todos los formularios del sistema usan esta ventana central (nunca paneles laterales)."
        footer={
          <>
            <StudioSpacer />
            {demoStep === 'uno' ? <Button onClick={() => setDemoStep('dos')}>Siguiente</Button> : <Button onClick={() => setDrawer(false)}>Listo</Button>}
          </>
        }
      >
        <StudioSection icon={<Sparkles size={18} />} title="Sección" text="Bloque con ícono, título y acciones.">
          <div className={styles.formGrid} style={{ gridTemplateColumns: '1fr' }}>
            <Select label="Categoría" options={[{ value: 'todas', label: 'Todas' }, { value: 'pap', label: 'Papelería' }]} value="todas" />
            <Checkbox label="Solo productos agotados" />
            <Switch label="Incluir inactivos" />
          </div>
        </StudioSection>
      </StudioDialog>

      <SupervisorAuthorizationDialog
        open={authorizing}
        onOpenChange={setAuthorizing}
        action="sales.discount"
        pct={12}
        summary="Ejemplo: descuento del 12 % sobre una linterna LED de $ 59.500"
        onAuthorized={(r) => toast.success(`Autorizado por ${r.authorizer.fullName}`, { description: 'Token de un solo uso, válido 2 minutos (ejemplo).' })}
      />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="¿Anular la venta V-000123?"
        description="La venta se conserva con estado anulada y se revierten inventario, caja y asientos. Esta acción queda auditada."
        confirmLabel="Anular venta"
        requireReason
        loading={confirming}
        onConfirm={(reason) => {
          setConfirming(true)
          setTimeout(() => {
            setConfirming(false)
            setConfirm(false)
            toast.success('Venta anulada (ejemplo)', { description: `Motivo: ${reason}` })
          }, 900)
        }}
      />
    </>
  )
}
