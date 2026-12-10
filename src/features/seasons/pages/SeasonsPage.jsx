import { useRef, useState } from 'react'
import { motion } from 'motion/react'
import { CalendarClock, Eye, EyeOff, Lock, Music, Pin, Play, PowerOff, Trash2, Upload } from 'lucide-react'
import { Badge, Button, Card, PageHeader, Select, Skeleton, toast } from '../../../design-system'
import { formatDateTime } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { useSeasonActions, useSeasonAdmin } from '../api'
import { SEASONS, datesLabel, seasonFor } from '../calendar'
import { HeroArt } from '../HeroArt'
import { SONGS } from '../melodies'
import { songLength, stopMelody, usePlaying } from '../player'
import { Equalizer, SeasonHero } from '../SeasonHero'
import { useSeason } from '../seasonContext'
import h from '../SeasonHero.module.css'
import s from './SeasonsPage.module.css'

const TRACK_MAX = 8 * 1024 * 1024
const MODES = [
  { id: 'auto', icon: CalendarClock, title: 'Automático', text: 'Cada temporada se activa sola en sus fechas.' },
  { id: 'forced', icon: Pin, title: 'Forzar una temporada', text: 'Todas las empresas ven la temporada que elijas, sin importar la fecha.' },
  { id: 'off', icon: PowerOff, title: 'Apagado', text: 'Sin decoración ni música para nadie.' },
]

function ModeCard({ data, canEdit }) {
  const { save } = useSeasonActions()
  const [mode, setMode] = useState(data.mode)
  const [forced, setForced] = useState(data.forcedSeason ?? 'christmas')
  const dirty = mode !== data.mode || (mode === 'forced' && forced !== data.forcedSeason)
  return (
    <Card className={s.card}>
      <div className={s.card__head}>
        <div>
          <h2 className={s.card__title}>Para todas las empresas</h2>
          <p className={s.card__sub}>Decide cómo se decora NexMarket en todos los negocios.</p>
        </div>
        {!canEdit && (
          <Badge tone="neutral" icon={<Lock size={12} />}>
            Solo el superadmin cambia esto
          </Badge>
        )}
      </div>
      <div className={s.modes} role="radiogroup" aria-label="Modo de las temporadas">
        {MODES.map((m) => {
          const Icon = m.icon
          const on = mode === m.id
          return (
            <button key={m.id} type="button" role="radio" aria-checked={on} disabled={!canEdit} className={s.mode} data-on={on || undefined} onClick={() => setMode(m.id)}>
              {on && <motion.span layoutId="season-mode" className={s.mode__bg} transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <span className={s.mode__icon}>
                <Icon size={18} />
              </span>
              <span className={s.mode__text}>
                <strong>{m.title}</strong>
                <small>{m.text}</small>
              </span>
            </button>
          )
        })}
      </div>
      {mode === 'forced' && (
        <div className={s.forced}>
          <Select label="Temporada para todas las empresas" value={forced} onValueChange={setForced} disabled={!canEdit} options={SEASONS.map((x) => ({ value: x.id, label: x.name, description: datesLabel(x) }))} />
        </div>
      )}
      <div className={s.card__foot}>
        <small className={s.meta}>{data.updatedAt ? `Último cambio: ${data.updatedBy ?? 'Nexoon'} · ${formatDateTime(data.updatedAt)}` : 'Nunca se ha cambiado: va por fecha.'}</small>
        {canEdit && (
          <Button disabled={!dirty} loading={save.isPending} onClick={() => save.mutate({ mode, forcedSeason: mode === 'forced' ? forced : null })}>
            Guardar para todas
          </Button>
        )}
      </div>
    </Card>
  )
}

function PreviewCard() {
  const { preview, setPreview } = useSeason()
  return (
    <Card className={`${s.card} ${s.preview} ${preview ? s['preview--on'] : ''}`}>
      <div className={s.card__head}>
        <div>
          <h2 className={s.card__title}>
            <Eye size={18} /> Vista previa solo para ti
          </h2>
          <p className={s.card__sub}>Prueba cualquier temporada en tu navegador. Las empresas no notan nada.</p>
        </div>
      </div>
      <Select
        aria-label="Temporada de vista previa"
        value={preview ?? 'config'}
        onValueChange={(v) => setPreview(v === 'config' ? null : v)}
        options={[{ value: 'config', label: 'Igual que las empresas' }, { value: 'none', label: 'Sin decoración' }, ...SEASONS.map((x) => ({ value: x.id, label: x.name }))]}
      />
      {preview && (
        <Button variant="secondary" size="sm" iconLeft={<EyeOff />} onClick={() => setPreview(null)}>
          Salir de la vista previa
        </Button>
      )}
    </Card>
  )
}

function SeasonCard({ season, data, canEdit, index }) {
  const { season: active, preview, setPreview, playSeason } = useSeason()
  const { save, upload, removeTrack } = useSeasonActions()
  const playing = usePlaying()
  const file = useRef(null)
  const track = data.tracks?.[season.id]
  const isPlaying = playing === season.id
  const byDate = seasonFor()?.id === season.id
  const isForced = data.mode === 'forced' && data.forcedSeason === season.id
  const pick = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > TRACK_MAX) return toast.error('La canción debe pesar máximo 8 MB.')
    upload.mutate({ season: season.id, file: f })
  }
  return (
    <motion.article className={s.season} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05, duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }} data-active={active?.id === season.id || undefined}>
      <div className={h.thumb} data-season={season.id}>
        <HeroArt seasonId={season.id} />
        <div className={s.season__badges}>
          {active?.id === season.id && (
            <Badge tone="success" dot pulse size="sm">
              {preview ? 'En tu pantalla' : 'Activa ahora'}
            </Badge>
          )}
          {isForced && (
            <Badge tone="warning" size="sm">
              Forzada
            </Badge>
          )}
          {byDate && !isForced && (
            <Badge tone="info" size="sm">
              Por fecha hoy
            </Badge>
          )}
        </div>
      </div>
      <div className={s.season__body}>
        <div>
          <h3 className={s.season__name}>{season.name}</h3>
          <p className={s.season__dates}>{datesLabel(season)}</p>
        </div>
        <button type="button" className={s.player} data-on={isPlaying || undefined} onClick={() => (isPlaying ? stopMelody() : playSeason(season.id))} aria-label={isPlaying ? `Detener la música de ${season.name}` : `Escuchar la música de ${season.name}`}>
          <span className={s.player__btn}>{isPlaying ? <Equalizer /> : <Play size={14} fill="currentColor" />}</span>
          <span className={s.player__text}>
            <strong>{track ? track.name : SONGS[season.id]?.title}</strong>
            <small>{track ? 'Canción subida' : `Arreglo del sistema · ${songLength(season.id)} s`}</small>
          </span>
          {track && <Music size={14} className={s.player__note} />}
        </button>
        <div className={s.season__actions}>
          <Button size="sm" variant={preview === season.id ? 'subtle' : 'secondary'} iconLeft={<Eye />} onClick={() => setPreview(preview === season.id ? null : season.id)}>
            {preview === season.id ? 'Quitar de mi pantalla' : 'Ver en mi pantalla'}
          </Button>
          {canEdit && !isForced && (
            <Button size="sm" variant="ghost" iconLeft={<Pin />} loading={save.isPending && save.variables?.forcedSeason === season.id} onClick={() => save.mutate({ mode: 'forced', forcedSeason: season.id })}>
              Forzar para todas
            </Button>
          )}
          {canEdit && (
            <>
              <input ref={file} type="file" hidden accept="audio/mpeg,audio/ogg,audio/mp4,audio/x-m4a,.mp3,.ogg,.m4a" onChange={pick} />
              <Button size="sm" variant="ghost" iconLeft={<Upload />} loading={upload.isPending && upload.variables?.season === season.id} onClick={() => file.current?.click()}>
                {track ? 'Cambiar canción' : 'Subir canción'}
              </Button>
              {track && (
                <Button size="sm" variant="ghost" iconOnly aria-label={`Quitar la canción de ${season.name}`} loading={removeTrack.isPending && removeTrack.variables === season.id} onClick={() => removeTrack.mutate(season.id)}>
                  <Trash2 />
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </motion.article>
  )
}

/** Nexoon › Temporadas: el superadmin decide la decoración de todas las empresas; soporte solo consulta. */
export function SeasonsPage() {
  const { user } = useAuth()
  const { season } = useSeason()
  const q = useSeasonAdmin()
  const canEdit = user?.platformRole === 'superadmin'
  return (
    <>
      <PageHeader title="Temporadas" description="Decoración y música de las fechas especiales en todas las empresas. Solo la ve el equipo de Nexoon." breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Temporadas' }]} />
      <div className={s.page}>
        {season ? (
          <SeasonHero />
        ) : (
          <Card className={s.empty}>
            <PowerOff size={22} />
            <div>
              <strong>Ahora mismo no hay decoración</strong>
              <p>{q.data?.mode === 'off' ? 'Las temporadas están apagadas para todas las empresas.' : 'Hoy no hay ninguna temporada en el calendario.'}</p>
            </div>
          </Card>
        )}
        <div className={s.top}>
          {q.data ? <ModeCard key={`${q.data.mode}-${q.data.forcedSeason}-${q.data.version}`} data={q.data} canEdit={canEdit} /> : <Skeleton height={240} />}
          <PreviewCard />
        </div>
        <section>
          <header className={s.gallery__head}>
            <h2>Las 9 temporadas</h2>
            <p>Escucha la música, pruébala en tu pantalla{canEdit ? ', fuerza una temporada o sube tu propia canción (MP3, OGG o M4A de máximo 8 MB; solo música que tengas derecho a usar)' : ''}.</p>
          </header>
          <div className={s.gallery}>
            {q.data
              ? SEASONS.map((x, i) => <SeasonCard key={x.id} season={x} data={q.data} canEdit={canEdit} index={i} />)
              : SEASONS.map((x) => <Skeleton key={x.id} height={300} />)}
          </div>
        </section>
      </div>
    </>
  )
}
