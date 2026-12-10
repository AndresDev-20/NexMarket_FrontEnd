// Foco inicial de ventanas (Modal y StudioDialog).
/** Al abrir, el cursor va al primer campo editable (no al botón de cerrar). */
export function focusFirstField(event) {
  const root = event.currentTarget instanceof Element ? event.currentTarget : event.target
  const field = root?.querySelector?.('input:not([disabled]):not([type="hidden"]):not([readonly]), textarea:not([disabled])')
  if (field) {
    event.preventDefault()
    field.focus()
  }
}
