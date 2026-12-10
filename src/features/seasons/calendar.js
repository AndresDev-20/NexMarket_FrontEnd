// Temporadas especiales de Colombia (decisión del usuario 10/12/2026). Solo diseño del frontend: el sistema
// detecta la temporada por la fecha del equipo y muestra su decoración y su melodía.
// Rangos [mes, día] inclusive; una temporada puede tener varios rangos.

export const SEASONS = [
  { id: 'newyear', name: 'Año Nuevo', greeting: '¡Feliz Año Nuevo!', ranges: [[[1, 1], [1, 6]]], particle: 'confetti', colors: ['#F5C542', '#FFE08A', '#5FA8FF', '#E8EDF5'] },
  { id: 'valentine', name: 'San Valentín', greeting: 'Feliz San Valentín', ranges: [[[2, 7], [2, 14]]], particle: 'heart', colors: ['#F43F5E', '#FB7185', '#FDA4AF', '#E11D48'] },
  { id: 'kids', name: 'Día del Niño', greeting: '¡Feliz Día del Niño!', ranges: [[[4, 1], [4, 30]]], particle: 'confetti', colors: ['#F59E0B', '#22C55E', '#3B82F6', '#EC4899', '#A855F7'] },
  { id: 'mother', name: 'Mes de la Madre', greeting: 'Feliz mes, mamá', ranges: [[[5, 1], [5, 31]]], particle: 'petal', colors: ['#EC4899', '#F9A8D4', '#C084FC', '#FB7185'] },
  { id: 'father', name: 'Mes del Padre', greeting: 'Feliz mes, papá', ranges: [[[6, 1], [6, 30]]], particle: 'star', colors: ['#1E6BFF', '#0B3FD9', '#5FA8FF', '#F59E0B'] },
  { id: 'independence', name: 'Independencia de Colombia', greeting: '¡Viva Colombia!', ranges: [[[7, 15], [7, 20]], [[8, 5], [8, 7]]], particle: 'confetti', colors: ['#FCD116', '#003893', '#CE1126'] },
  { id: 'friendship', name: 'Amor y Amistad', greeting: 'Feliz Amor y Amistad', ranges: [[[9, 1], [9, 30]]], particle: 'heart', colors: ['#E11D48', '#FB7185', '#F472B6', '#FDA4AF'] },
  { id: 'halloween', name: 'Halloween', greeting: '¡Feliz Halloween!', ranges: [[[10, 1], [10, 31]]], particle: 'leaf', colors: ['#F97316', '#7C3AED', '#22C55E', '#111827'] },
  { id: 'christmas', name: 'Navidad', greeting: '¡Feliz Navidad!', ranges: [[[12, 1], [12, 31]]], particle: 'snow', colors: ['#DC2626', '#16A34A', '#F5C542', '#2F7BFF'] },
]

const code = (m, d) => m * 100 + d

/** Temporada vigente para una fecha (o null). */
export function seasonFor(date = new Date()) {
  const c = code(date.getMonth() + 1, date.getDate())
  return SEASONS.find((s) => s.ranges.some(([[m1, d1], [m2, d2]]) => c >= code(m1, d1) && c <= code(m2, d2))) ?? null
}

export const seasonById = (id) => SEASONS.find((s) => s.id === id) ?? null
