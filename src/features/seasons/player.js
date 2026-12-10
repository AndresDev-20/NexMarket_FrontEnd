// Reproductor de temporada: sintetiza el arreglo (melodía, acordes, bajo, percusión, eco y reverberación) con Web Audio,
// o reproduce la canción propia que el superadmin subió para esa temporada. Una sola cosa suena a la vez.
import { useSyncExternalStore } from 'react'
import { SONGS } from './melodies'

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const midiOf = (n) => {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n)
  if (!m) return null
  return (Number(m[3]) + 1) * 12 + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)
}
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12)
const parse = (str) =>
  str
    .trim()
    .split(/\s+/)
    .map((t) => {
      const [n, b] = t.split(':')
      return [n, Number(b ?? 1)]
    })

/** «C», «Am», «G7», «F#m», «Bb» → semitonos del acorde sobre la fundamental (MIDI de la fundamental en octava 3). */
function chordOf(sym) {
  if (sym === 'N') return null
  const m = /^([A-G][#b]?)(m7|m|7)?$/.exec(sym)
  if (!m) return null
  const root = midiOf(`${m[1]}3`)
  const third = m[2]?.startsWith('m') ? 3 : 4
  const tones = [0, third, 7]
  if (m[2]?.endsWith('7')) tones.push(m[2] === 'm7' ? 10 : 10)
  return { root, tones }
}

// ---------------------------------------------------------------------------
// Estado compartido (para que los botones ▶/■ se enteren)
// ---------------------------------------------------------------------------
let ctx = null
let current = null // { id, stop }
const listeners = new Set()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const playingId = () => current?.id ?? null

/** Id de la temporada que suena ahora (o null). */
export const usePlaying = () => useSyncExternalStore(subscribe, playingId, () => null)
export const isPlaying = () => Boolean(current)

export function stopMelody(fade = 0.25) {
  if (!current) return
  const c = current
  current = null
  c.stop(fade)
  emit()
}

/** Desvanece lo que suena durante `seconds` y lo detiene (cierre de la animación de bienvenida). */
export const fadeOutMelody = (seconds = 0.9) => stopMelody(seconds)

function audioContext() {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  // iPhone/iPad: que la música suene aunque el teléfono esté en modo silencio (Safari 17+)
  try {
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'
  } catch {
    /* no soportado */
  }
  ctx = ctx ?? new AC()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

let unlocked = false
/**
 * Desbloquea el sonido: llamarlo de forma SÍNCRONA dentro de un clic o una tecla (p. ej. en el formulario de ingreso).
 * Safari y varios navegadores móviles solo permiten audio si el contexto arranca y suena algo durante el gesto;
 * por eso se reproduce un instante de silencio.
 */
export function unlockAudio() {
  try {
    const ac = audioContext()
    if (!ac || (unlocked && ac.state === 'running')) return
    const buf = ac.createBuffer(1, 1, 22050)
    const src = ac.createBufferSource()
    src.buffer = buf
    src.connect(ac.destination)
    src.start(0)
    if (ac.state === 'running') unlocked = true
  } catch {
    /* sin Web Audio */
  }
}

// ---------------------------------------------------------------------------
// Instrumentos
// ---------------------------------------------------------------------------
let noise = null
function noiseBuffer(ac) {
  if (noise) return noise
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return noise
}

function impulse(ac, seconds = 2.2) {
  const len = Math.floor(ac.sampleRate * seconds)
  const buf = ac.createBuffer(2, len, ac.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3
  }
  return buf
}

function makeVoices(ac, dry, wet, sources) {
  const track = (n) => (sources.push(n), n)
  const osc = (type, f, t, end) => {
    const o = track(ac.createOscillator())
    o.type = type
    o.frequency.value = f
    o.start(t)
    o.stop(end)
    return o
  }
  const env = (t, peak, attack, decayTo, end) => {
    const g = ac.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(peak, t + attack)
    g.gain.exponentialRampToValueAtTime(Math.max(decayTo, 0.0001), end)
    return g
  }
  const out = (node, send = 0.3) => {
    node.connect(dry)
    if (send) {
      const s = ac.createGain()
      s.gain.value = send
      node.connect(s).connect(wet)
    }
  }

  const tone = {
    // Campana: fundamental + parciales inarmónicos, cola larga
    bell(m, t, d, v = 1) {
      const end = t + Math.max(d, 1.6)
      for (const [mul, g] of [[1, 1], [2, 0.38], [3, 0.16], [4.2, 0.07]]) {
        const e = env(t, 0.22 * g * v, 0.004, 0.0001, end)
        osc('sine', hz(m) * mul, t, end).connect(e)
        out(e, 0.35)
      }
    },
    // Caja de música: brillante y corta
    box(m, t, d, v = 1) {
      const end = t + Math.max(d, 0.9)
      for (const [mul, g] of [[1, 1], [4, 0.22], [6.8, 0.06]]) {
        const e = env(t, 0.22 * g * v, 0.003, 0.0001, end)
        osc('sine', hz(m) * mul, t, end).connect(e)
        out(e, 0.4)
      }
    },
    piano(m, t, d, v = 1) {
      const end = t + Math.max(d * 1.2, 1.2)
      const e = env(t, 0.2 * v, 0.006, 0.0001, end)
      osc('triangle', hz(m), t, end).connect(e)
      const e2 = env(t, 0.06 * v, 0.004, 0.0001, t + 0.5)
      osc('sine', hz(m) * 2, t, t + 0.5).connect(e2)
      out(e, 0.25)
      out(e2, 0.2)
    },
    // Cuerda pellizcada (pizzicato / arpa): diente de sierra con filtro que se cierra
    pluck(m, t, d, v = 1) {
      const end = t + Math.max(Math.min(d, 0.5), 0.25)
      const f = ac.createBiquadFilter()
      f.type = 'lowpass'
      f.Q.value = 2
      f.frequency.setValueAtTime(3200, t)
      f.frequency.exponentialRampToValueAtTime(380, end)
      const e = env(t, 0.2 * v, 0.003, 0.0001, end)
      osc('sawtooth', hz(m), t, end).connect(f).connect(e)
      out(e, 0.3)
    },
    harp(m, t, d, v = 1) {
      const end = t + Math.max(d, 1.4)
      const f = ac.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.setValueAtTime(2600, t)
      f.frequency.exponentialRampToValueAtTime(700, end)
      const e = env(t, 0.24 * v, 0.003, 0.0001, end)
      osc('triangle', hz(m), t, end).connect(f).connect(e)
      osc('sine', hz(m) * 2, t, end).connect(e)
      out(e, 0.45)
    },
    // Metales: dos sierras levemente desafinadas, ataque suave y filtro
    brass(m, t, d, v = 1) {
      const rel = 0.09
      const end = t + d + rel
      const f = ac.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.setValueAtTime(700, t)
      f.frequency.linearRampToValueAtTime(2300, t + 0.06)
      f.frequency.linearRampToValueAtTime(1500, t + d)
      const g = ac.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(0.11 * v, t + 0.04)
      g.gain.setValueAtTime(0.09 * v, t + Math.max(d - 0.02, 0.05))
      g.gain.exponentialRampToValueAtTime(0.0001, end)
      osc('sawtooth', hz(m), t, end).connect(f)
      osc('sawtooth', hz(m) * 1.004, t, end).connect(f)
      f.connect(g)
      out(g, 0.25)
    },
    // Colchón de acordes
    pad(m, t, d, v = 1) {
      const end = t + d + 0.35
      const f = ac.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = 1300
      const g = ac.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(0.045 * v, t + Math.min(0.25, d / 2))
      g.gain.setValueAtTime(0.04 * v, t + d)
      g.gain.exponentialRampToValueAtTime(0.0001, end)
      osc('triangle', hz(m) * 0.997, t, end).connect(f)
      osc('triangle', hz(m) * 1.003, t, end).connect(f)
      f.connect(g)
      out(g, 0.5)
    },
    bass(m, t, d, v = 1) {
      const end = t + Math.max(Math.min(d, 1.2), 0.18)
      const e = env(t, 0.32 * v, 0.006, 0.0001, end)
      osc('triangle', hz(m), t, end).connect(e)
      const e2 = env(t, 0.18 * v, 0.004, 0.0001, end)
      osc('sine', hz(m) / 2, t, end).connect(e2)
      out(e, 0.05)
      out(e2, 0)
    },
  }

  const noiseHit = (t, { type, freq, q = 1, peak, len, send = 0.15 }) => {
    const src = track(ac.createBufferSource())
    src.buffer = noiseBuffer(ac)
    const f = ac.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    const e = env(t, peak, 0.002, 0.0001, t + len)
    src.connect(f).connect(e)
    out(e, send)
    src.start(t)
    src.stop(t + len + 0.02)
  }
  const drum = {
    kick(t, v = 1) {
      const o = osc('sine', 130, t, t + 0.3)
      o.frequency.exponentialRampToValueAtTime(42, t + 0.14)
      const e = env(t, 0.5 * v, 0.003, 0.0001, t + 0.28)
      o.connect(e)
      out(e, 0)
    },
    snare(t, v = 1) {
      noiseHit(t, { type: 'bandpass', freq: 1900, q: 0.8, peak: 0.16 * v, len: 0.16 })
      const e = env(t, 0.08 * v, 0.002, 0.0001, t + 0.1)
      osc('triangle', 190, t, t + 0.12).connect(e)
      out(e, 0.1)
    },
    clap(t, v = 1) {
      for (const k of [0, 0.012, 0.024]) noiseHit(t + k, { type: 'bandpass', freq: 1300, q: 1.2, peak: 0.1 * v, len: 0.09 })
    },
    hat(t, v = 1) {
      noiseHit(t, { type: 'highpass', freq: 7500, peak: 0.05 * v, len: 0.045, send: 0.05 })
    },
    // Cascabeles de trineo: varias sacudidas agudas muy seguidas
    jingle(t, v = 1) {
      for (const k of [0, 0.018, 0.034]) noiseHit(t + k, { type: 'bandpass', freq: 9000, q: 3, peak: 0.07 * v, len: 0.1, send: 0.2 })
    },
    shaker(t, v = 1) {
      noiseHit(t, { type: 'highpass', freq: 5200, peak: 0.03 * v, len: 0.06, send: 0.05 })
    },
    timpani(t, v = 1) {
      const o = osc('sine', 82, t, t + 0.7)
      o.frequency.exponentialRampToValueAtTime(70, t + 0.6)
      const e = env(t, 0.35 * v, 0.004, 0.0001, t + 0.65)
      o.connect(e)
      out(e, 0.3)
      noiseHit(t, { type: 'lowpass', freq: 400, peak: 0.08 * v, len: 0.12 })
    },
  }
  return { tone, drum }
}

// ---------------------------------------------------------------------------
// Secuenciador
// ---------------------------------------------------------------------------
function schedule(song, ac, dry, wet, sources) {
  const { tone, drum } = makeVoices(ac, dry, wet, sources)
  let t0 = ac.currentTime + 0.08
  for (const sec of song.sections) {
    const beat = 60 / sec.bpm
    const shift = (sec.octave ?? 0) * 12
    const lead = parse(sec.lead)
    const total = lead.reduce((a, [, b]) => a + b, 0)
    // Melodía
    let t = t0
    for (const [n, b] of lead) {
      const m = midiOf(n)
      if (m != null) tone[sec.voice](m + shift, t, b * beat * 0.95)
      t += b * beat
    }
    // Acordes: colchón, arpegio y bajo
    let tc = t0
    for (const [sym, b] of parse(sec.chords)) {
      const ch = chordOf(sym)
      const len = b * beat
      if (ch) {
        const triad = ch.tones.slice(0, 3).map((s) => ch.root + 12 + s)
        if (sec.pad) for (const m of triad) tone.pad(m, tc, len)
        if (sec.arp) {
          const steps = Math.round(b * 2)
          for (let i = 0; i < steps; i++) tone.box(ch.root + 24 + ch.tones[i % ch.tones.length], tc + i * beat * 0.5, beat * 0.5, 0.32)
        }
        const r = ch.root - 12
        if (sec.bass === 'root') tone.bass(r, tc, len)
        if (sec.bass === 'oompah')
          for (let i = 0; i < b; i++) i % 2 ? tone.pad(ch.root + 12 + ch.tones[1], tc + i * beat, beat * 0.4, 0.8) : tone.bass(i % 4 === 2 ? r + 7 : r, tc + i * beat, beat * 0.9)
        if (sec.bass === 'pump') for (let i = 0; i < b * 2; i++) tone.bass(r, tc + i * beat * 0.5, beat * 0.4, i % 2 ? 0.7 : 1)
        if (sec.bass === 'waltz')
          for (let i = 0; i < b; i++) {
            const at = tc + i * beat
            if ((Math.round((tc - t0) / beat) + i) % 3 === 0) tone.bass(r, at, beat * 0.9)
            else for (const m of triad) tone.pad(m, at, beat * 0.35, 1.2)
          }
      }
      tc += len
    }
    // Percusión
    const beats = Math.round(total * 2)
    for (let i = 0; i < beats; i++) {
      const at = t0 + i * beat * 0.5
      const onBeat = i % 2 === 0
      const pos = (i / 2) % 4
      switch (sec.drums) {
        case 'jingle':
          drum.jingle(at, onBeat ? 1 : 0.6)
          if (pos === 0 || pos === 2) onBeat && drum.kick(at, 0.8)
          if (pos === 1 || pos === 3) onBeat && drum.clap(at, 0.7)
          break
        case 'pop':
          drum.hat(at, onBeat ? 1 : 0.6)
          if (onBeat && (pos === 0 || pos === 2)) drum.kick(at)
          if (onBeat && (pos === 1 || pos === 3)) drum.clap(at)
          break
        case 'march':
          if (onBeat && (pos === 0 || pos === 2)) drum.kick(at, 0.9)
          if (onBeat && (pos === 1 || pos === 3)) drum.snare(at)
          if (!onBeat && pos === 3.5) drum.snare(at, 0.5)
          drum.hat(at, 0.5)
          break
        case 'waltz': {
          const w = (i / 2) % 3
          if (onBeat && w === 0) drum.kick(at, 0.7)
          else if (onBeat) drum.jingle(at, 0.7)
          break
        }
        case 'soft':
          drum.shaker(at, onBeat ? 1 : 0.6)
          if (onBeat && pos === 0) drum.kick(at, 0.45)
          break
        case 'spooky':
          if (onBeat && (pos === 0 || pos === 2)) drum.timpani(at, pos === 0 ? 1 : 0.7)
          break
        default:
      }
    }
    t0 += total * beat
  }
  return t0
}

/**
 * Toca la música de una temporada: la canción subida (trackUrl) o el arreglo del sistema.
 * @returns {Function} detener
 */
export function playMelody(seasonId, { trackUrl, volume = 0.5 } = {}) {
  stopMelody()
  if (trackUrl) {
    const audio = new Audio(trackUrl)
    audio.volume = Math.min(1, volume * 1.2)
    const stop = (fade = 0) => {
      if (!fade) {
        audio.pause()
        audio.src = ''
        return
      }
      const from = audio.volume
      const t0 = performance.now()
      const tick = () => {
        const k = Math.min(1, (performance.now() - t0) / (fade * 1000))
        audio.volume = Math.max(0, from * (1 - k))
        if (k < 1) requestAnimationFrame(tick)
        else {
          audio.pause()
          audio.src = ''
        }
      }
      requestAnimationFrame(tick)
    }
    audio.addEventListener('ended', () => current?.id === seasonId && stopMelody())
    audio.play().catch(() => current?.id === seasonId && stopMelody())
    current = { id: seasonId, stop }
    emit()
    return stopMelody
  }
  const song = SONGS[seasonId]
  const ac = song ? audioContext() : null
  if (!ac) return () => {}
  const master = ac.createGain()
  master.gain.value = volume
  const comp = ac.createDynamicsCompressor()
  comp.threshold.value = -14
  comp.ratio.value = 4
  const dry = ac.createGain()
  dry.connect(comp).connect(master).connect(ac.destination)
  // Envío de efectos: eco corto + reverberación
  const wet = ac.createGain()
  const verb = ac.createConvolver()
  verb.buffer = impulse(ac)
  const delay = ac.createDelay(1)
  delay.delayTime.value = 0.27
  const fb = ac.createGain()
  fb.gain.value = 0.22
  const dl = ac.createGain()
  dl.gain.value = 0.35
  wet.connect(verb).connect(comp)
  wet.connect(delay).connect(fb).connect(delay)
  delay.connect(dl).connect(comp)

  const sources = []
  const end = schedule(song, ac, dry, wet, sources)
  const timer = setTimeout(() => current?.id === seasonId && stopMelody(), (end - ac.currentTime + 2) * 1000)
  const stop = (fade = 0.25) => {
    clearTimeout(timer)
    const now = ac.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setValueAtTime(master.gain.value, now)
    master.gain.linearRampToValueAtTime(0.0001, now + fade)
    setTimeout(() => {
      for (const s of sources) {
        try {
          s.stop()
        } catch {
          /* ya terminó */
        }
      }
      master.disconnect()
    }, fade * 1000 + 60)
  }
  current = { id: seasonId, stop }
  emit()
  return stopMelody
}

/** Duración aproximada del arreglo del sistema, en segundos. */
export function songLength(seasonId) {
  const song = SONGS[seasonId]
  if (!song) return 0
  return Math.round(song.sections.reduce((a, s) => a + (parse(s.lead).reduce((x, [, b]) => x + b, 0) * 60) / s.bpm, 0))
}

/**
 * Sonido de marca NexMarket (~2,5 s) para la bienvenida fuera de temporada: «bip» del lector y un arpegio brillante.
 */
export function playBrandChime({ volume = 0.45 } = {}) {
  stopMelody()
  const ac = audioContext()
  if (!ac) return
  const master = ac.createGain()
  master.gain.value = volume
  master.connect(ac.destination)
  const wet = ac.createGain()
  wet.gain.value = 0.5
  const verb = ac.createConvolver()
  verb.buffer = impulse(ac, 1.6)
  wet.connect(verb).connect(master)
  const t = ac.currentTime + 0.05
  const note = (f, at, d, type = 'sine', peak = 0.22) => {
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.type = type
    o.frequency.value = f
    g.gain.setValueAtTime(0.0001, at)
    g.gain.linearRampToValueAtTime(peak, at + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, at + d)
    o.connect(g)
    g.connect(master)
    g.connect(wet)
    o.start(at)
    o.stop(at + d + 0.05)
  }
  // «bip» del escáner (1,15 s) y arpegio mayor ascendente (2 s)
  note(1760, t + 1.15, 0.12, 'square', 0.06)
  ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(f, t + 1.4 + i * 0.12, 1.4, 'triangle', 0.18))
  note(1567.98, t + 1.95, 1.8, 'sine', 0.1)
  current = {
    id: 'nexmarket',
    stop: (fade = 0.25) => {
      const now = ac.currentTime
      master.gain.cancelScheduledValues(now)
      master.gain.setValueAtTime(master.gain.value, now)
      master.gain.linearRampToValueAtTime(0.0001, now + fade)
      setTimeout(() => master.disconnect(), fade * 1000 + 60)
    },
  }
  emit()
}
