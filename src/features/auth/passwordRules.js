// Misma política que el backend (CLAUDE.md §10): 8+ caracteres, letras y números.
export const PASSWORD_RULES = [
  { id: 'length', label: 'Mínimo 8 caracteres', test: (v) => v.length >= 8 },
  { id: 'letter', label: 'Al menos una letra', test: (v) => /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(v) },
  { id: 'number', label: 'Al menos un número', test: (v) => /\d/.test(v) },
]

export const meetsPasswordPolicy = (v) => PASSWORD_RULES.every((r) => r.test(v))

// Misma política que el backend (BR-AUT-008): 6 dígitos, sin secuencias ni un dígito repetido.
export function pinIsValid(pin) {
  if (!/^\d{6}$/.test(pin)) return false
  if (/^(\d)\1{5}$/.test(pin)) return false
  return !('0123456789'.includes(pin) || '9876543210'.includes(pin))
}
