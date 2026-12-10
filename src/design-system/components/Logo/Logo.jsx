// Archivos oficiales de marca (variante B · etiqueta + código de barras). No se modifican (CLAUDE.md §11.1).
// Los SVG traen margen interno amplio (y el horizontal oscuro, un fondo #050A18), así que aquí se recorta
// el área visible para que `height` sea la altura real del dibujo.
const SOURCES = {
  mark: '/brand/nexmarket-mark.svg',
  icon: '/brand/nexmarket-icon.svg',
  'horizontal-dark': '/brand/nexmarket-logo-horizontal-dark.svg',
  'horizontal-light': '/brand/nexmarket-logo-horizontal-light.svg',
  vertical: '/brand/nexmarket-logo-vertical.svg',
}

// Caja del dibujo dentro del lienzo (fracciones), medida sobre los PNG oficiales.
const HORIZONTAL = { x0: 0.066, x1: 0.945, y0: 0.238, y1: 0.758, ratio: 1281 / 480 }
const CROP = {
  'horizontal-dark': { ...HORIZONTAL, blend: true },
  'horizontal-light': HORIZONTAL,
  mark: { x0: 0.113, x1: 0.839, y0: 0.1875, y1: 0.812, ratio: 1 },
}

/** @param {'mark'|'icon'|'horizontal-dark'|'horizontal-light'|'vertical'} variant */
export function Logo({ variant = 'mark', height = 32, className, alt = 'NexMarket' }) {
  const crop = CROP[variant]
  if (!crop) {
    return <img src={SOURCES[variant]} alt={alt} style={{ height, width: 'auto' }} className={className} draggable={false} />
  }
  const imgH = height / (crop.y1 - crop.y0)
  const imgW = imgH * crop.ratio
  return (
    <span
      className={className}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      style={{ display: 'inline-block', width: imgW * (crop.x1 - crop.x0), height, overflow: 'hidden', flex: 'none' }}
    >
      <img
        src={SOURCES[variant]}
        alt=""
        draggable={false}
        style={{
          width: imgW,
          height: imgH,
          maxWidth: 'none',
          marginLeft: -imgW * crop.x0,
          marginTop: -imgH * crop.y0,
          // El horizontal oscuro trae fondo #050A18: "lighten" lo funde con cualquier superficie oscura.
          mixBlendMode: crop.blend ? 'lighten' : undefined,
        }}
      />
    </span>
  )
}
