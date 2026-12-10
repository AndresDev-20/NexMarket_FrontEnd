import { createElement } from 'react'
import { Package } from 'lucide-react'
import { CATEGORY_ICONS } from '../visuals'

/** Ícono de una categoría por su nombre guardado (Package si no tiene). */
export function CategoryGlyph({ name, size = 16 }) {
  return createElement(CATEGORY_ICONS[name] ?? Package, { size })
}
