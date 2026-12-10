import { Award, FolderTree, Package, Tags } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { useAuth } from '../../auth/AuthContext'
import { useBrands, useCategories, usePriceLists, useProducts } from '../api/catalog.api'
import { CATALOG_SECTIONS } from '../sections'

/** Productos: portada con cifras del catálogo + pestañas de sus secciones. */
export function CatalogLayout() {
  const { company, can } = useAuth()
  const products = useProducts({ page: 1, pageSize: 1, status: 'active' })
  const categories = useCategories()
  const brands = useBrands()
  const lists = usePriceLists()
  const subs = categories.data?.filter((c) => c.parentId).length

  return (
    <ModuleLayout
      icon={Package}
      title="Productos"
      description={`El catálogo de ${company?.name ?? 'tu empresa'}: referencias, códigos de barras, presentaciones y precios.`}
      breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Productos' }]}
      stats={[
        { key: 'products', label: 'Productos activos', value: products.data?.meta.total, icon: Package, tone: 'blue' },
        { key: 'categories', label: subs !== undefined ? `Categorías · ${subs} subcategorías` : 'Categorías', value: categories.data?.length, icon: FolderTree, tone: 'violet' },
        { key: 'brands', label: 'Marcas', value: brands.data?.length, icon: Award, tone: 'cyan' },
        { key: 'lists', label: 'Listas de precios', value: lists.data?.filter((l) => l.isActive).length, icon: Tags, tone: 'amber' },
      ]}
      sections={CATALOG_SECTIONS.filter((s) => !s.access || can(s.access)).map((s) => ({ to: s.path ? `/productos/${s.path}` : '/productos', label: s.label, icon: s.icon }))}
      layoutId="catalog-pill"
      navLabel="Secciones del catálogo"
    />
  )
}
