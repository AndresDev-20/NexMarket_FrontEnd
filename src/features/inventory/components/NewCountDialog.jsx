import { useState } from 'react'
import { motion } from 'motion/react'
import { ClipboardCheck, Layers, PackageSearch, Warehouse, X } from 'lucide-react'
import { Badge, Button, Combobox, Modal, Switch } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { useAuth } from '../../auth/AuthContext'
import { useCategories } from '../../catalog/api/catalog.api'
import { useInventoryActions } from '../api/inventory.api'
import { BranchSelect } from './InvUi'
import { ProductPicker } from './ProductPicker'
import s from '../pages/inventory.module.css'

const SCOPES = [
  { value: 'all', label: 'Toda la sucursal', hint: 'Todos los productos con inventario', icon: Warehouse },
  { value: 'categories', label: 'Por categorías', hint: 'Incluye sus subcategorías', icon: Layers },
  { value: 'products', label: 'Productos puntuales', hint: 'Una lista corta', icon: PackageSearch },
]

/** Iniciar una toma física: sucursal, alcance y conteo ciego. Al crearla se congelan las existencias. */
export function NewCountDialog({ open, onClose, onCreated }) {
  const { branch } = useAuth()
  const categories = useCategories()
  const { createCount } = useInventoryActions()
  const [branchId, setBranchId] = useState(branch?.uuid)
  const [scope, setScope] = useState('all')
  const [cats, setCats] = useState([])
  const [products, setProducts] = useState([])
  const [blind, setBlind] = useState(true)
  const [error, setError] = useState(null)
  const catById = new Map((categories.data ?? []).map((c) => [c.uuid, c]))

  const start = async () => {
    if (scope === 'categories' && !cats.length) return setError('Elige al menos una categoría.')
    if (scope === 'products' && !products.length) return setError('Agrega al menos un producto.')
    setError(null)
    try {
      const c = await createCount.mutateAsync({
        branchId,
        blind,
        scope: { type: scope, ...(scope === 'categories' && { categoryIds: cats }), ...(scope === 'products' && { productIds: products.map((p) => p.uuid) }) },
      })
      onCreated(c)
    } catch (err) {
      setError(err?.response?.data?.error?.message ?? 'No se pudo iniciar la toma.')
    }
    return undefined
  }

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      size="lg"
      title="Nueva toma física"
      description="Al iniciarla se congelan las existencias del sistema. Lo que se venda mientras cuentas se tiene en cuenta al aprobar."
      icon={<ClipboardCheck size={20} />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button iconLeft={<ClipboardCheck />} loading={createCount.isPending} onClick={start}>
            Iniciar toma
          </Button>
        </>
      }
    >
      <div className={s.stack}>
        <BranchSelect value={branchId} onChange={setBranchId} includeAll={false} />
        <div className={s.scope} role="radiogroup" aria-label="Qué se cuenta">
          {SCOPES.map((o) => (
            <motion.button key={o.value} type="button" role="radio" aria-checked={scope === o.value} className={cn(s.reason, scope === o.value && s['reason--on'])} onClick={() => setScope(o.value)} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
              <o.icon size={18} />
              <strong>{o.label}</strong>
              <small>{o.hint}</small>
            </motion.button>
          ))}
        </div>
        {scope === 'categories' && (
          <>
            <Combobox
              label="Agregar categoría"
              options={(categories.data ?? []).filter((c) => c.isActive && !cats.includes(c.uuid)).map((c) => ({ value: c.uuid, label: c.fullName }))}
              value=""
              onValueChange={(v) => v && setCats((x) => [...x, v])}
              placeholder="Busca la categoría"
              searchPlaceholder="Buscar categoría…"
            />
            <div className={s.filters}>
              {cats.map((id) => (
                <Badge key={id} tone="primary">
                  {catById.get(id)?.fullName}
                  <button type="button" aria-label="Quitar categoría" onClick={() => setCats((x) => x.filter((c) => c !== id))} style={{ all: 'unset', cursor: 'pointer', marginLeft: 4 }}>
                    <X size={12} />
                  </button>
                </Badge>
              ))}
            </div>
          </>
        )}
        {scope === 'products' && (
          <>
            <ProductPicker exclude={new Set(products.map((p) => p.uuid))} onPick={(p) => setProducts((x) => [...x, p])} />
            <div className={s.filters}>
              {products.map((p) => (
                <Badge key={p.uuid} tone="primary">
                  {p.name}
                  <button type="button" aria-label={`Quitar ${p.name}`} onClick={() => setProducts((x) => x.filter((y) => y.uuid !== p.uuid))} style={{ all: 'unset', cursor: 'pointer', marginLeft: 4 }}>
                    <X size={12} />
                  </button>
                </Badge>
              ))}
            </div>
          </>
        )}
        <Switch label="Conteo ciego" description="Quien cuenta no ve lo que dice el sistema (recomendado: evita contar «para que cuadre»)." checked={blind} onCheckedChange={setBlind} />
        {error && (
          <p className={s.out} role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
