import * as Menu from '@radix-ui/react-dropdown-menu'
import { Music, Music2, Play, Sparkles, Square, VolumeX } from 'lucide-react'
import { useState } from 'react'
import { Glyph } from './Glyph'
import { GARLAND } from './decor'
import { isPlaying, stopMelody } from './player'
import { useSeason } from './seasonContext'
import styles from './Seasons.module.css'

/** Botón de la temporada en la barra superior: ver de qué temporada se trata, apagar la decoración o la música. */
export function SeasonToggle({ menuClass, itemClass, labelClass, sepClass }) {
  const { season, decor, sound, setDecor, setSound, play } = useSeason()
  const [, force] = useState(0)
  if (!season) return null
  const [kind, ci] = (GARLAND[season.id] ?? [['star', 0]])[0]
  return (
    <Menu.Root onOpenChange={() => force((n) => n + 1)}>
      <Menu.Trigger className={styles.toggle} aria-label={`Temporada: ${season.name}`} data-off={!decor || undefined}>
        <Glyph kind={kind} color={season.colors[ci % season.colors.length]} size={20} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className={menuClass} sideOffset={8} align="end">
          <Menu.Label className={labelClass}>
            Temporada: {season.name}
          </Menu.Label>
          <Menu.Item className={itemClass} onSelect={() => setDecor(!decor)}>
            <Sparkles size={16} /> {decor ? 'Quitar la decoración' : 'Mostrar la decoración'}
          </Menu.Item>
          <Menu.Item className={itemClass} onSelect={() => setSound(!sound)}>
            {sound ? <VolumeX size={16} /> : <Music size={16} />} {sound ? 'Silenciar la música de temporada' : 'Activar la música de temporada'}
          </Menu.Item>
          <Menu.Separator className={sepClass} />
          {isPlaying() ? (
            <Menu.Item className={itemClass} onSelect={() => stopMelody()}>
              <Square size={16} /> Detener la melodía
            </Menu.Item>
          ) : (
            <Menu.Item className={itemClass} onSelect={() => play()}>
              {sound ? <Play size={16} /> : <Music2 size={16} />} Escuchar la melodía
            </Menu.Item>
          )}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
