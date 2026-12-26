/** Squares of cloth breaking off the corners, as on this season's shirts. Always the same squares for the same seed. */

const CELL = 24
const noise = (x, y, seed) => { const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v) }

/** `corners` lists { x, y, reach }: thick at the corner, thinning to single squares at `reach` cells away. `avoid` keeps words clear. */
export function pixels(color, corners, { width = 1080, height = 1350, seed = 1, second = null, avoid = [] } = {}) {
  const cells = Array.from({ length: Math.ceil(width / CELL) * Math.ceil(height / CELL) }, (_, i) => [i % Math.ceil(width / CELL), Math.floor(i / Math.ceil(width / CELL))])
  const squares = cells.flatMap(([cx, cy]) => {
    const near = Math.max(...corners.map((c) => 1 - Math.hypot((cx * CELL - c.x) / CELL, (cy * CELL - c.y) / CELL) / c.reach))
    const covered = avoid.some((a) => cx * CELL < a.x + a.w && (cx + 1) * CELL > a.x && cy * CELL < a.y + a.h && (cy + 1) * CELL > a.y)
    if (covered || near <= 0 || noise(Math.floor(cx / 2), Math.floor(cy / 2), seed) * 0.5 + noise(cx, cy, seed) * 0.5 > near * 1.15) return []
    return [`<rect x="${cx * CELL}" y="${cy * CELL}" width="${CELL + 0.5}" height="${CELL + 0.5}" fill="${second && noise(cx, cy, seed + 5) > 0.72 ? second : color}"></rect>`]
  })
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges" aria-hidden="true" style="position:absolute;inset:0">${squares.join('')}</svg>`
}
