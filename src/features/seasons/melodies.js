// Melodías cortas por temporada, tocadas por el navegador (Web Audio): sin archivos de audio.
// Solo dominio público (Jingle Bells — J. L. Pierpont, 1857; Auld Lang Syne — tradicional escocesa;
// Ah! vous dirai-je, maman — tradicional francesa) o melodías originales de NexMarket. [nota, pulsos]
const s = (str) =>
  str
    .trim()
    .split(/\s+/)
    .map((t) => {
      const [n, b] = t.split(':')
      return [n, Number(b ?? 1)]
    })

export const MELODIES = {
  christmas: { bpm: 200, wave: 'bell', notes: s('E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 E5 D5 D5 E5 D5:2 G5:2 E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 G5 G5 F5 D5 C5:4') },
  newyear: { bpm: 104, wave: 'triangle', notes: s('C4 F4:1.5 F4:.5 F4 A4 G4:1.5 F4:.5 G4 A4 F4:1.5 F4:.5 A4 C5 D5:3 D5 C5:1.5 A4:.5 A4 F4 G4:1.5 F4:.5 G4 A4 F4:1.5 D4:.5 D4 C4 F4:3') },
  kids: { bpm: 150, wave: 'triangle', notes: s('C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2 G5 G5 F5 F5 E5 E5 D5:2 G5 G5 F5 F5 E5 E5 D5:2 C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2') },
  halloween: { bpm: 132, wave: 'spooky', notes: s('A3:.5 C4:.5 E4:.5 D#4:.5 E4 R:.5 A3:.5 C4:.5 E4:.5 F4:.5 E4 R:.5 E4:.5 D#4:.5 D4:.5 C#4:.5 C4 B3:.5 A3:2 R:.5 A4:.5 G#4:.5 G4:.5 F#4:.5 F4 E4:.5 A3:3') },
  valentine: { bpm: 120, wave: 'bell', notes: s('C5 E5 G5 E5 F5:2 D5 F5 A5 F5 G5:2 E5 G5 C6 B5 A5 G5 F5 E5 D5 C5:3') },
  friendship: { bpm: 126, wave: 'bell', notes: s('E5 G5 A5:2 G5 E5 C5:2 D5 E5 F5 E5 D5:2 G4 C5 E5 G5:2 A5 G5 E5 D5 C5:3') },
  mother: { bpm: 132, wave: 'triangle', notes: s('G4 C5 E5 D5:2 C5 B4 A4 G4 C5:3 E5 F5 G5 A5:2 G5 F5 E5 D5 C5:3') },
  father: { bpm: 128, wave: 'triangle', notes: s('C4 E4 G4 C5:2 G4 A4 B4 C5:2 E5 D5 C5 B4 A4 G4:2 C5 G4 E4 C4:2') },
  independence: { bpm: 132, wave: 'triangle', notes: s('G4 G4 C5 C5 E5 E5 D5:2 D5 E5 F5 E5 D5 C5:2 G4 C5 E5 G5:2 F5 D5 C5:3') },
}
