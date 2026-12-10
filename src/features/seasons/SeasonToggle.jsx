import * as Menu from '@radix-ui/react-dropdown-menu'
import { Eye, Music, Music2, Play, Settings2, Sparkles, Square, VolumeX } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Glyph } from './Glyph'
import { GARLAND } from './decor'
import { stopMelody, usePlaying } from './player'
import { useSeason } from './seasonContext'
import styles from './Seasons.module.css'

/** Botón de la temporada en la barra superior: ver la temporada, apagar la decoración o la música, escucharla. */
export function SeasonToggle({ menuClass, itemClass, labelClass, sepClass }) {
  const { season, decor, sound, setDecor, setSound, play, preview, setPreview } = useSeason()
  const { isPlatform } = useAuth()
  const playing = usePlaying()
  const navigate = useNavigate()
  if (!season) return null
  const [kind, ci] = (GARLAND[season.id] ?? [['star', 0]])[0]
  return (
    <Menu.Root>
      <Menu.Trigger className={styles.toggle} aria-label={`Temporada: ${season.name}`} data-off={!decor || undefined} data-playing={playing ? true : undefined}>
        <Glyph kind={kind} color={season.colors[ci % season.colors.length]} size={20} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className={menuClass} sideOffset={8} align="end">
          <Menu.Label className={labelClass}>
            Temporada: {season.name}
            {preview && ' (vista previa)'}
          </Menu.Label>
          <Menu.Item className={itemClass} onSelect={() => setDecor(!decor)}>
            <Sparkles size={16} /> {decor ? 'Quitar la decoración' : 'Mostrar la decoración'}
          </Menu.Item>
          <Menu.Item className={itemClass} onSelect={() => setSound(!sound)}>
            {sound ? <VolumeX size={16} /> : <Music size={16} />} {sound ? 'Silenciar la música de temporada' : 'Activar la música de temporada'}
          </Menu.Item>
          <Menu.Separator className={sepClass} />
          {playing ? (
            <Menu.Item className={itemClass} onSelect={() => stopMelody()}>
              <Square size={16} /> Detener la música
            </Menu.Item>
          ) : (
            <Menu.Item className={itemClass} onSelect={() => play()}>
              {sound ? <Play size={16} /> : <Music2 size={16} />} Escuchar la música
            </Menu.Item>
          )}
          {isPlatform && (
            <>
              <Menu.Separator className={sepClass} />
              {preview && (
                <Menu.Item className={itemClass} onSelect={() => setPreview(null)}>
                  <Eye size={16} /> Salir de la vista previa
                </Menu.Item>
              )}
              <Menu.Item className={itemClass} onSelect={() => navigate('/plataforma/temporadas')}>
                <Settings2 size={16} /> Administrar temporadas
              </Menu.Item>
            </>
          )}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
