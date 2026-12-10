import { createContext, useContext } from 'react'

export const SeasonContext = createContext({ season: null, decor: false, sound: false, setDecor: () => {}, setSound: () => {}, play: () => {}, still: false })

/** Temporada vigente y preferencias del usuario (decoración y música). */
export const useSeason = () => useContext(SeasonContext)
