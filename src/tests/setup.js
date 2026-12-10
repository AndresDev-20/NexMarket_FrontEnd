import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { MotionGlobalConfig } from 'motion/react'
import { server, resetMockState } from './mocks/server'
import { sessionStore } from '../lib/session'

// Las pantallas se cargan de forma diferida (lazy): la primera transformación de un módulo puede tardar
// más de 1 s con la máquina cargada. Se espera hasta 5 s antes de dar por fallida una búsqueda.
configure({ asyncUtilTimeout: 20000 })

// En pruebas las animaciones terminan al instante (las salidas de página no bloquean la navegación).
MotionGlobalConfig.skipAnimations = true

// Polyfills que jsdom no trae y que usan Radix, cmdk y Motion
if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: () => false,
  })
}
globalThis.ResizeObserver =
  globalThis.ResizeObserver ||
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || function () {}
Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture || (() => false)
Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture || (() => {})

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
  resetMockState()
  sessionStore.clear()
  window.localStorage.clear()
  // La bandera de la bienvenida vive en sessionStorage: sin limpiarla, su ventana modal tapa la siguiente prueba
  window.sessionStorage.clear()
})
afterAll(() => server.close())
