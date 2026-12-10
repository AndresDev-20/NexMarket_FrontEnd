import { FolderTree, Package, Percent, Ruler, Tags, Award } from 'lucide-react'

/** Secciones del módulo Productos (todas se ven con products.view; editar exige products.manage o price_edit). */
export const CATALOG_SECTIONS = [
  { path: '', label: 'Productos', description: 'Referencias, códigos y precios', icon: Package },
  { path: 'categorias', label: 'Categorías', description: 'Categorías y subcategorías', icon: FolderTree },
  { path: 'marcas', label: 'Marcas', description: 'Fabricantes y marcas', icon: Award },
  { path: 'unidades', label: 'Unidades', description: 'Unidad, caja, docena, kilo…', icon: Ruler },
  { path: 'listas-de-precios', label: 'Listas de precios', description: 'General, mayorista…', icon: Tags },
  // F18: solo quien importa y actualiza precios de forma masiva
  { path: 'precios-masivos', label: 'Precios masivos', description: 'Subir o bajar muchos precios', icon: Percent, access: { permission: 'products.import' } },
]

export const CATALOG_RULE = { permission: 'products.view' }
