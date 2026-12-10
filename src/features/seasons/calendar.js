// Temporadas especiales de Colombia (decisión del usuario 10/12/2026). Solo diseño del frontend: el sistema
// detecta la temporada por la fecha del equipo y muestra su decoración y su melodía.
// Rangos [mes, día] inclusive; una temporada puede tener varios rangos.

export const SEASONS = [
  { id: 'newyear', name: 'Año Nuevo', greeting: '¡Feliz Año Nuevo!', message: 'Que este año llegue con buenas ventas y muchos clientes felices.', ranges: [[[1, 1], [1, 6]]], particle: 'confetti', colors: ['#F5C542', '#FFE08A', '#5FA8FF', '#E8EDF5'] },
  { id: 'valentine', name: 'San Valentín', greeting: 'Feliz San Valentín', message: 'Gracias por ponerle tanto cariño a tu negocio.', ranges: [[[2, 7], [2, 14]]], particle: 'heart', colors: ['#F43F5E', '#FB7185', '#FDA4AF', '#E11D48'] },
  { id: 'kids', name: 'Día del Niño', greeting: '¡Feliz Día del Niño!', message: 'Que no falten las sonrisas, los juegos y la alegría.', ranges: [[[4, 1], [4, 30]]], particle: 'confetti', colors: ['#F59E0B', '#22C55E', '#3B82F6', '#EC4899', '#A855F7'] },
  { id: 'mother', name: 'Mes de la Madre', greeting: 'Feliz mes, mamá', message: 'Para las mamás que sacan adelante su hogar y su negocio.', ranges: [[[5, 1], [5, 31]]], particle: 'petal', colors: ['#EC4899', '#F9A8D4', '#C084FC', '#FB7185'] },
  { id: 'father', name: 'Mes del Padre', greeting: 'Feliz mes, papá', message: 'Para los papás que trabajan con el corazón.', ranges: [[[6, 1], [6, 30]]], particle: 'star', colors: ['#1E6BFF', '#0B3FD9', '#5FA8FF', '#F59E0B'] },
  { id: 'independence', name: 'Independencia de Colombia', greeting: '¡Viva Colombia!', message: 'Orgullosos de nuestra tierra y de la gente que la mueve.', ranges: [[[7, 15], [7, 20]], [[8, 5], [8, 7]]], particle: 'confetti', colors: ['#FCD116', '#003893', '#CE1126'] },
  { id: 'friendship', name: 'Amor y Amistad', greeting: 'Feliz Amor y Amistad', message: 'Celebra con tus clientes, tu equipo y los tuyos.', ranges: [[[9, 1], [9, 30]]], particle: 'heart', colors: ['#E11D48', '#FB7185', '#F472B6', '#FDA4AF'] },
  { id: 'halloween', name: 'Halloween', greeting: '¡Feliz Halloween!', message: 'Dulce o truco: que tus ventas sean puro dulce.', ranges: [[[10, 1], [10, 31]]], particle: 'leaf', colors: ['#F97316', '#7C3AED', '#22C55E', '#111827'] },
  { id: 'christmas', name: 'Navidad', greeting: '¡Feliz Navidad!', message: 'Que la magia de estas fechas llene de alegría tu negocio.', ranges: [[[12, 1], [12, 31]]], particle: 'snow', colors: ['#DC2626', '#16A34A', '#F5C542', '#2F7BFF'] },
]

const code = (m, d) => m * 100 + d

/** Temporada vigente para una fecha (o null). */
export function seasonFor(date = new Date()) {
  const c = code(date.getMonth() + 1, date.getDate())
  return SEASONS.find((s) => s.ranges.some(([[m1, d1], [m2, d2]]) => c >= code(m1, d1) && c <= code(m2, d2))) ?? null
}

export const seasonById = (id) => SEASONS.find((s) => s.id === id) ?? null

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const LAST = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/** «Todo diciembre», «1 al 6 de enero», «15 al 20 de julio y 5 al 7 de agosto». */
export function datesLabel(season) {
  return season.ranges
    .map(([[m1, d1], [m2, d2]]) => {
      if (m1 === m2 && d1 === 1 && d2 === LAST[m1 - 1]) return `todo ${MONTHS[m1 - 1]}`
      if (m1 === m2) return `${d1} al ${d2} de ${MONTHS[m1 - 1]}`
      return `${d1} de ${MONTHS[m1 - 1]} al ${d2} de ${MONTHS[m2 - 1]}`
    })
    .join(' y ')
    .replace(/^./, (c) => c.toUpperCase())
}
