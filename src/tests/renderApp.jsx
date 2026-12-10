import { render } from '@testing-library/react'
import App from '../app/App'

/** Monta la app completa en una ruta (BrowserRouter real + API simulada con msw). */
export function renderApp(path = '/') {
  window.history.pushState({}, '', path)
  return render(<App />)
}
