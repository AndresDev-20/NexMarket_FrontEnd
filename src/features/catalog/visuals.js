// Identidad visual del catálogo (F5). Solo presentación.
import {
  Backpack,
  Baby,
  Bath,
  Battery,
  Bike,
  BookOpen,
  Brush,
  Cable,
  Candy,
  Car,
  Coffee,
  Dumbbell,
  Flashlight,
  Flower2,
  Gamepad2,
  Gem,
  Gift,
  Glasses,
  Hammer,
  Headphones,
  House,
  Lamp,
  Lightbulb,
  Music,
  Notebook,
  Package,
  Palette,
  PartyPopper,
  PawPrint,
  Pencil,
  Plug,
  Puzzle,
  Radio,
  Scissors,
  Shirt,
  Smartphone,
  Snowflake,
  Sofa,
  Sparkles,
  ToyBrick,
  Umbrella,
  Utensils,
  Watch,
  Wrench,
} from 'lucide-react'

/** Íconos disponibles para categorías (se guarda el nombre). */
export const CATEGORY_ICONS = {
  Package,
  Notebook,
  Pencil,
  BookOpen,
  Backpack,
  Palette,
  Scissors,
  ToyBrick,
  Puzzle,
  Car,
  Bike,
  Gamepad2,
  Baby,
  Smartphone,
  Headphones,
  Cable,
  Battery,
  Plug,
  Flashlight,
  Lightbulb,
  Radio,
  Music,
  House,
  Sofa,
  Lamp,
  Utensils,
  Coffee,
  Bath,
  Wrench,
  Hammer,
  Brush,
  Shirt,
  Glasses,
  Watch,
  Gem,
  Umbrella,
  Gift,
  PartyPopper,
  Snowflake,
  Flower2,
  Candy,
  PawPrint,
  Dumbbell,
  Sparkles,
}
export const categoryIcon = (name) => CATEGORY_ICONS[name] ?? Package

/** Paleta para categorías: tonos legibles sobre fondo claro, dentro del sistema Nexoon. */
export const CATEGORY_COLORS = ['#1E6BFF', '#0EA5E9', '#14B8A6', '#16A34A', '#84CC16', '#F59E0B', '#F97316', '#EF4444', '#EC4899', '#A855F7', '#6366F1', '#64748B']

/** Tono del margen para la etiqueta: bueno ≥ 30 %, aceptable ≥ 15 %, bajo < 15 %, pérdida < 0. */
export function marginTone(pct) {
  if (pct === null || pct === undefined || pct === '') return 'none'
  const n = Number(pct)
  if (n < 0) return 'loss'
  if (n < 15) return 'low'
  if (n < 30) return 'ok'
  return 'good'
}

/**
 * Margen ESTIMADO mientras se escribe (precio con IVA incluido). Solo para mostrar: el valor oficial lo
 * calcula el backend con aritmética decimal exacta al guardar.
 */
export function estimateMargin(price, cost, ratePct) {
  const p = Number(price)
  if (!(p > 0)) return null
  const base = p / (1 + Number(ratePct || 0) / 100)
  const profit = base - Number(cost || 0)
  return { base, profit, pct: (profit / base) * 100 }
}

/** Degradado de respaldo para productos sin foto (color de su categoría si lo tiene). */
export function productPlaceholder(seed = '') {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const hue = [218, 199, 172, 258, 232, 28, 340, 150][h % 8]
  return { background: `linear-gradient(135deg, hsl(${hue} 90% 96%), hsl(${hue} 80% 88%))`, color: `hsl(${hue} 70% 38%)` }
}
