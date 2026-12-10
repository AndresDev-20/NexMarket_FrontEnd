/** «hace 3 min», «hace 1 h»: el reloj de la cola se refresca con cada consulta. */
export function timeAgo(value) {
  const s = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000))
  if (s < 45) return 'hace un momento'
  const m = Math.round(s / 60)
  if (m < 60) return `hace ${m} min`
  const h = Math.floor(m / 60)
  return `hace ${h} h${m % 60 ? ` ${m % 60} min` : ''}`
}

/** Campanita corta con Web Audio (sin archivos): dos notas suaves. Si el navegador no deja sonar, no pasa nada. */
let ctx
export function chime() {
  try {
    ctx = ctx ?? new (window.AudioContext || window.webkitAudioContext)()
    const now = ctx.currentTime
    ;[880, 1318.5].forEach((f, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = f
      gain.gain.setValueAtTime(0.0001, now + i * 0.16)
      gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.16 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.5)
      osc.connect(gain).connect(ctx.destination)
      osc.start(now + i * 0.16)
      osc.stop(now + i * 0.16 + 0.55)
    })
  } catch {
    // sin audio
  }
}
