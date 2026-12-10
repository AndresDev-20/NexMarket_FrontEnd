// Arreglos de temporada (30–40 s), tocados por el navegador con Web Audio: melodía, acordes, bajo y percusión.
// Solo obras de dominio público o composiciones originales de NexMarket:
// - Jingle Bells (J. L. Pierpont, 1857) y We Wish You a Merry Christmas (tradicional inglesa)
// - Auld Lang Syne (tradicional escocesa)
// - En la gruta del rey de la montaña (E. Grieg, 1875)
// - Canon en re (J. Pachelbel, s. XVII)
// - Para Elisa (L. van Beethoven, 1810) e Himno a la alegría (L. van Beethoven, 1824)
// - Estrellita / Ah! vous dirai-je, maman (tradicional francesa)
// - Marcha festiva de Independencia: original de NexMarket
//
// Formato: `lead` = «nota:pulsos» (R = silencio); `chords` = «acorde:pulsos» (N = sin acorde).
// Cada sección define su tempo, instrumento principal y estilo de acompañamiento.

const TWINKLE = () =>
  'C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2 G5 G5 F5 F5 E5 E5 D5:2 G5 G5 F5 F5 E5 E5 D5:2 C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2'
const TWINKLE_CHORDS = 'C:4 F:2 C:2 F:2 C:2 G:2 C:2 C:2 F:2 C:2 G:2 C:2 F:2 C:2 G:2 C:4 F:2 C:2 F:2 C:2 G:2 C:2'

export const SONGS = {
  christmas: {
    title: 'Jingle Bells · We Wish You a Merry Christmas',
    sections: [
      {
        bpm: 168,
        voice: 'bell',
        pad: true,
        bass: 'oompah',
        drums: 'jingle',
        lead: 'E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 E5 D5 D5 E5 D5:2 G5:2 E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 G5 G5 F5 D5 C5:4',
        chords: 'C:4 C:4 C:4 C:4 F:4 C:4 D7:4 G7:4 C:4 C:4 C:4 C:4 F:4 C:4 G7:4 C:4',
      },
      {
        bpm: 152,
        voice: 'bell',
        pad: true,
        arp: true,
        bass: 'waltz',
        drums: 'waltz',
        lead: 'G4 C5 C5:.5 D5:.5 C5:.5 B4:.5 A4 A4 A4 D5 D5:.5 E5:.5 D5:.5 C5:.5 B4 G4 G4 E5 E5:.5 F5:.5 E5:.5 D5:.5 C5 A4 G4:.5 G4:.5 A4 D5 B4 C5:3',
        chords: 'G:1 C:3 F:3 D7:3 G:3 E7:3 Am:3 F:1 G7:2 C:3',
      },
    ],
  },
  newyear: {
    title: 'Auld Lang Syne',
    sections: [
      {
        bpm: 100,
        voice: 'piano',
        pad: true,
        bass: 'root',
        drums: 'soft',
        lead: 'C4 F4:1.5 F4:.5 F4 A4 G4:1.5 F4:.5 G4 A4 F4:1.5 F4:.5 A4 C5 D5:3 D5 C5:1.5 A4:.5 A4 F4 G4:1.5 F4:.5 G4 A4 F4:1.5 D4:.5 D4 C4 F4:3',
        chords: 'C:1 F:4 C7:4 F:4 Bb:4 F:4 C7:4 Dm:2 Bb:1 C7:1 F:3',
      },
      {
        bpm: 100,
        voice: 'bell',
        octave: 1,
        pad: true,
        arp: true,
        bass: 'oompah',
        drums: 'pop',
        lead: 'C4 F4:1.5 F4:.5 F4 A4 G4:1.5 F4:.5 G4 A4 F4:1.5 F4:.5 A4 C5 D5:3 D5 C5:1.5 A4:.5 A4 F4 G4:1.5 F4:.5 G4 A4 F4:1.5 D4:.5 D4 C4 F4:3',
        chords: 'C:1 F:4 C7:4 F:4 Bb:4 F:4 C7:4 Dm:2 Bb:1 C7:1 F:3',
      },
    ],
  },
  halloween: {
    title: 'En la gruta del rey de la montaña',
    sections: [104, 118, 136, 158].map((bpm, i) => ({
      bpm,
      voice: i < 2 ? 'pluck' : 'brass',
      octave: i % 2,
      pad: i > 0,
      bass: 'pump',
      drums: i < 2 ? 'spooky' : 'pop',
      lead: 'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4 F4:.5 C#4:.5 F4 E4:.5 C4:.5 E4 B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 A4:.5 F#4:.5 D4:.5 F#4:.5 A4:2',
      chords: 'Bm:4 C#:2 C:2 Bm:4 D:4',
    })).concat([{ bpm: 158, voice: 'brass', pad: true, bass: 'root', drums: 'spooky', lead: 'B3 R B3:2', chords: 'Bm:4' }]),
  },
  valentine: canon({ voice: 'harp', bpm: 80, drums: 'soft' }),
  friendship: canon({ voice: 'box', bpm: 90, drums: 'pop' }),
  mother: {
    title: 'Para Elisa',
    sections: [0, 1].map((i) => ({
      bpm: 200,
      voice: 'piano',
      pad: i === 1,
      bass: 'root',
      lead: 'E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 R C4 E4 A4 B4:2 R E4 G#4 B4 C5:2 R E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 R C4 E4 A4 B4:2 R E4 C5 B4 A4:4',
      chords: 'N:8 Am:6 E:6 Am:6 N:6 Am:6 E:6 Am:4',
    })),
  },
  father: {
    title: 'Himno a la alegría',
    sections: [
      {
        bpm: 126,
        voice: 'brass',
        pad: true,
        bass: 'oompah',
        drums: 'march',
        lead: 'E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 E5:1.5 D5:.5 D5:2 E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 D5:1.5 C5:.5 C5:2 D5 D5 E5 C5 D5 E5:.5 F5:.5 E5 C5 D5 E5:.5 F5:.5 E5 D5 C5 D5 G4:2 E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 D5:1.5 C5:.5 C5:2',
        chords: 'C:4 G:4 C:4 C:2 G:2 C:4 G:4 C:4 G:2 C:2 G:2 C:2 G:2 C:2 G:4 C:2 G:2 C:4 G:4 C:4 G:2 C:2',
      },
    ],
  },
  kids: {
    title: 'Estrellita',
    sections: [
      { bpm: 150, voice: 'box', pad: false, bass: 'oompah', drums: 'pop', lead: TWINKLE(), chords: TWINKLE_CHORDS },
      { bpm: 156, voice: 'bell', pad: true, arp: true, bass: 'oompah', drums: 'pop', lead: TWINKLE(), chords: TWINKLE_CHORDS },
    ],
  },
  independence: {
    title: 'Marcha festiva (original de NexMarket)',
    sections: [
      {
        bpm: 122,
        voice: 'brass',
        pad: true,
        bass: 'oompah',
        drums: 'march',
        lead: 'C5 E5 G5:1.5 E5:.5 F5 D5 B4:2 C5 E5 G5:1.5 C6:.5 B5:2 G5:2 A5 F5 D5:1.5 F5:.5 G5 E5 C5:2 D5 F5 E5 D5 C5:4',
        chords: 'C:4 G:4 C:4 G:4 F:4 C:4 G:4 C:4',
      },
      {
        bpm: 126,
        voice: 'brass',
        pad: true,
        arp: true,
        bass: 'oompah',
        drums: 'march',
        lead: 'E5 G5 C6:1.5 G5:.5 A5 F5 D5:2 E5 G5 C6:1.5 E6:.5 D6:2 B5:2 C6 A5 F5:1.5 A5:.5 B5 G5 E5:2 F5 A5 G5 B4 C5:4',
        chords: 'C:4 F:2 G:2 C:4 G:4 F:4 G:2 C:2 G:4 C:4',
      },
    ],
  },
}

/** Canon de Pachelbel: las dos líneas superiores en blancas y una variación en negras sobre el bajo continuo. */
function canon({ voice, bpm, drums }) {
  const chords = 'D:2 A:2 Bm:2 F#m:2 G:2 D:2 G:2 A:2'
  return {
    title: 'Canon en re (Pachelbel)',
    sections: [
      { bpm, voice, pad: true, bass: 'root', lead: 'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2', chords },
      { bpm, voice, pad: true, arp: true, bass: 'root', drums: 'soft', lead: 'D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 G4:2 E4:2', chords },
      { bpm, voice, pad: true, arp: true, bass: 'root', drums, lead: 'F#5 D5 E5 C#5 D5 B4 C#5 A4 B4 G4 A4 F#4 G4 B4 A4 C#5', chords },
      { bpm, voice, pad: true, bass: 'root', lead: 'D5:4', chords: 'D:4' },
    ],
  }
}
