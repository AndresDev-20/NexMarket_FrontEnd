import { MELODIES } from './melodies'

const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }
const freq = (n) => {
  const m = /^([A-G]#?)(\d)$/.exec(n)
  if (!m) return null
  const midi = (Number(m[2]) + 1) * 12 + SEMI[m[1]]
  return 440 * 2 ** ((midi - 69) / 12)
}

let ctx = null
let current = null

/** Toca la melodía de la temporada a volumen bajo. Devuelve una función para detenerla. */
export function playMelody(seasonId, { volume = 0.07 } = {}) {
  const mel = MELODIES[seasonId]
  const AC = window.AudioContext || window.webkitAudioContext
  if (!mel || !AC) return () => {}
  stopMelody()
  ctx = ctx ?? new AC()
  if (ctx.state === 'suspended') ctx.resume()
  const master = ctx.createGain()
  master.gain.value = volume
  let out = master
  if (mel.wave === 'spooky') {
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 1100
    master.connect(lp)
    out = lp
  }
  out.connect(ctx.destination)
  const beat = 60 / mel.bpm
  let t = ctx.currentTime + 0.05
  const oscs = []
  for (const [n, b] of mel.notes) {
    const f = freq(n)
    const dur = b * beat
    if (f) {
      // Timbre: campana (fundamental + armónico) o triángulo; envolvente corta para que suene «de juguete»
      const parts = mel.wave === 'bell' ? [[f, 'sine', 1], [f * 2, 'sine', 0.35], [f * 3, 'sine', 0.12]] : mel.wave === 'spooky' ? [[f, 'sawtooth', 0.6], [f * 1.005, 'square', 0.25]] : [[f, 'triangle', 1]]
      for (const [hz, type, g] of parts) {
        const o = ctx.createOscillator()
        const env = ctx.createGain()
        o.type = type
        o.frequency.value = hz
        env.gain.setValueAtTime(0, t)
        env.gain.linearRampToValueAtTime(g, t + 0.012)
        env.gain.exponentialRampToValueAtTime(0.0008, t + Math.min(dur * 0.95, mel.wave === 'bell' ? 1.2 : dur))
        o.connect(env).connect(master)
        o.start(t)
        o.stop(t + dur + 0.05)
        oscs.push(o)
      }
    }
    t += dur
  }
  const timer = setTimeout(() => stopMelody(), (t - ctx.currentTime + 0.3) * 1000)
  current = { oscs, master, timer }
  return stopMelody
}

export function stopMelody() {
  if (!current) return
  clearTimeout(current.timer)
  for (const o of current.oscs) {
    try {
      o.stop()
    } catch {
      /* ya se detuvo */
    }
  }
  current.master.disconnect()
  current = null
}

export const isPlaying = () => Boolean(current)
