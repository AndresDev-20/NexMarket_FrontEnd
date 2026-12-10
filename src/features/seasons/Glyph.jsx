/** Adornos pequeños (24×24) dibujados en SVG, originales. `c` = color principal. */
const shapes = {
  bulb: (c) => (
    <>
      <rect x="9.5" y="1" width="5" height="4" rx="1" fill="#8E99AA" />
      <path d="M12 5c-4 0-6 4-6 8s2.7 9 6 9 6-5 6-9-2-8-6-8z" fill={c} />
      <ellipse cx="9.8" cy="11" rx="1.4" ry="3" fill="#fff" opacity=".55" />
    </>
  ),
  ball: (c) => (
    <>
      <rect x="10" y="1" width="4" height="3.5" rx="1" fill="#F5C542" />
      <circle cx="12" cy="13.5" r="9" fill={c} />
      <path d="M3.5 12c3 2 14 2 17 0" stroke="#fff" strokeWidth="1.4" fill="none" opacity=".7" />
      <circle cx="8.5" cy="9.5" r="2" fill="#fff" opacity=".5" />
    </>
  ),
  star: (c) => <path d="M12 1.5l3.1 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.3l-6.4 3.6 1.5-7.1L1.7 8.9l7.2-.8z" fill={c} stroke="#fff" strokeOpacity=".35" />,
  cane: (c) => (
    <>
      <path d="M15 22V8a4 4 0 0 0-8 0" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M15 22V8a4 4 0 0 0-8 0" stroke={c} strokeWidth="4" fill="none" strokeLinecap="round" strokeDasharray="2.6 2.6" />
    </>
  ),
  bell: (c) => (
    <>
      <path d="M12 2a2 2 0 0 1 2 2c4 1 5 5 5 9l2 4H3l2-4c0-4 1-8 5-9a2 2 0 0 1 2-2z" fill={c} />
      <circle cx="12" cy="20" r="2.4" fill="#B45309" />
    </>
  ),
  firework: (c) => (
    <g stroke={c} strokeWidth="2" strokeLinecap="round">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <line key={a} x1="12" y1="12" x2={12 + 9 * Math.cos((a * Math.PI) / 180)} y2={12 + 9 * Math.sin((a * Math.PI) / 180)} />
      ))}
      <circle cx="12" cy="12" r="2" fill="#fff" stroke="none" />
    </g>
  ),
  glass: (c) => (
    <>
      <path d="M7 2h10l-1.2 8a3.8 3.8 0 0 1-7.6 0z" fill={c} opacity=".9" />
      <path d="M12 14v6M8 22h8" stroke="#C9D1DD" strokeWidth="2" strokeLinecap="round" />
      <circle cx="11" cy="6" r="1" fill="#fff" />
      <circle cx="13.5" cy="8" r=".8" fill="#fff" />
    </>
  ),
  pumpkin: (c) => (
    <>
      <path d="M12 6c1-3 3-4 4-4" stroke="#16A34A" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="8" cy="14" rx="5" ry="7" fill={c} />
      <ellipse cx="16" cy="14" rx="5" ry="7" fill={c} />
      <ellipse cx="12" cy="14" rx="4.5" ry="7.5" fill={c} stroke="#C2410C" strokeOpacity=".4" />
      <path d="M8.5 12l1.5-1.5 1.5 1.5zM12.5 12l1.5-1.5 1.5 1.5zM8.5 16.5q3.5 2.5 7 0" fill="#3B1F06" stroke="#3B1F06" strokeLinejoin="round" />
    </>
  ),
  bat: (c) => <path d="M12 9c1-2 2.5-2 3-1 2-2 5-2 8 0-2 0-3 2-3 4-1-1-3-1-4 1-1-1-2.5-1-4 1-1.5-2-3-2-4-1-1-2-2.5-1-4-1 0-2-1-4-3-4 3-2 6-2 8 0 .5-1 2-1 3 1z" fill={c} />,
  ghost: () => (
    <>
      <path d="M5 22V11a7 7 0 0 1 14 0v11l-2.3-2-2.3 2-2.4-2-2.3 2-2.4-2z" fill="#F4F7FB" />
      <circle cx="9.5" cy="11" r="1.3" fill="#111827" />
      <circle cx="14.5" cy="11" r="1.3" fill="#111827" />
      <ellipse cx="12" cy="15" rx="1.4" ry="1.8" fill="#111827" />
    </>
  ),
  spider: (c) => (
    <>
      <line x1="12" y1="0" x2="12" y2="10" stroke="#C9D1DD" strokeWidth=".8" />
      <g stroke={c} strokeWidth="1.4" fill="none" strokeLinecap="round">
        <path d="M9 13l-5-3M9 15l-6 0M9 17l-5 3M15 13l5-3M15 15l6 0M15 17l5 3" />
      </g>
      <ellipse cx="12" cy="15" rx="4" ry="4.5" fill={c} />
      <circle cx="10.6" cy="13.8" r=".8" fill="#F97316" />
      <circle cx="13.4" cy="13.8" r=".8" fill="#F97316" />
    </>
  ),
  flag: (c) => <path d="M2 2h20L12 22z" fill={c} />,
  heart: (c) => (
    <>
      <path d="M12 21s-8.5-5.3-8.5-11.2A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 8.5 3.2C20.5 15.7 12 21 12 21z" fill={c} />
      <ellipse cx="8" cy="9.5" rx="1.5" ry="2.2" fill="#fff" opacity=".45" transform="rotate(-25 8 9.5)" />
    </>
  ),
  envelope: (c) => (
    <>
      <rect x="2" y="6" width="20" height="14" rx="2" fill="#FFF1F2" />
      <path d="M2.5 7l9.5 7 9.5-7" stroke={c} strokeWidth="1.6" fill="none" />
      <path d="M12 16.5s-2.6-1.6-2.6-3.3a1.4 1.4 0 0 1 2.6-.7 1.4 1.4 0 0 1 2.6.7c0 1.7-2.6 3.3-2.6 3.3z" fill={c} />
    </>
  ),
  flower: (c) => (
    <>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="12" cy="6.5" rx="3.6" ry="5" fill={c} transform={`rotate(${a} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="3.2" fill="#FCD34D" />
    </>
  ),
  tulip: (c) => (
    <>
      <path d="M12 13v10" stroke="#16A34A" strokeWidth="2" />
      <path d="M12 19c-3-1-5-3-5-5 2 0 4 2 5 5z" fill="#22C55E" />
      <path d="M6 4l3 3 3-5 3 5 3-3v6a6 6 0 0 1-12 0z" fill={c} />
    </>
  ),
  tie: (c) => (
    <>
      <path d="M9 2h6l-1.5 3h-3z" fill={c} />
      <path d="M10.5 5h3l2.5 12-4 5-4-5z" fill={c} />
      <path d="M9.5 10l5-2M9 14l6-2.5" stroke="#fff" strokeOpacity=".35" strokeWidth="1.4" />
    </>
  ),
  hat: (c) => (
    <>
      <path d="M6 15c0-6 2-10 6-10s6 4 6 10z" fill={c} />
      <rect x="6" y="12" width="12" height="2.5" fill="#F59E0B" />
      <ellipse cx="12" cy="16" rx="10" ry="3" fill={c} />
    </>
  ),
  balloon: (c) => (
    <>
      <path d="M12 18c0 2-2 2.5-1 5" stroke="#8E99AA" strokeWidth="1" fill="none" />
      <ellipse cx="12" cy="9" rx="7" ry="8.5" fill={c} />
      <path d="M11 17.4h2l-1 1.6z" fill={c} />
      <ellipse cx="9.3" cy="6" rx="1.6" ry="2.6" fill="#fff" opacity=".45" />
    </>
  ),
  kite: (c) => (
    <>
      <path d="M12 1l7 9-7 10-7-10z" fill={c} />
      <path d="M12 1v19M5 10h14" stroke="#fff" strokeOpacity=".6" />
      <path d="M12 20c-2 1 1 2-1 3" stroke="#8E99AA" fill="none" />
    </>
  ),
  snow: (c) => (
    <g stroke={c} strokeWidth="1.8" strokeLinecap="round">
      <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" />
      <path d="M9.5 4l2.5 2 2.5-2M9.5 20l2.5-2 2.5 2" fill="none" />
    </g>
  ),
  confetti: (c) => <rect x="8" y="4" width="8" height="14" rx="1.5" fill={c} />,
  petal: (c) => <path d="M12 2c5 4 6 12 0 20-6-8-5-16 0-20z" fill={c} opacity=".9" />,
  leaf: (c) => <path d="M4 20C4 9 11 3 21 3c0 10-6 17-17 17zm0 0l9-9" fill={c} stroke="#3B1F06" strokeOpacity=".35" />,
}

export function Glyph({ kind, color, size = 22, className, style }) {
  const draw = shapes[kind] ?? shapes.star
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {draw(color)}
    </svg>
  )
}
