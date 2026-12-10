// Bandera de «mostrar bienvenida»: la pone el login exitoso y la consume la primera pantalla del sistema.
const FLAG = 'nx.welcome'

export function requestWelcome() {
  try {
    window.sessionStorage.setItem(FLAG, '1')
  } catch {
    /* almacenamiento bloqueado: sin bienvenida */
  }
}

export function takeWelcome() {
  try {
    const v = window.sessionStorage.getItem(FLAG) === '1'
    window.sessionStorage.removeItem(FLAG)
    return v
  } catch {
    return false
  }
}
