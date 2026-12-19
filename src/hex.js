// The survey and the floor shader use the same two staggered lattices.
// The full rectangular sample grid remains the source of truth for saved worlds.
export function makeHexLayout(width, resolution) {
  const across = 26,
    pitch = width / across,
    stride = (pitch * Math.sqrt(3)) / 2
  const halfX = across / 2,
    halfZ = Math.round(width / (2 * stride))
  const cols = across + 1,
    rows = 2 * halfZ + 1
  const tiles = [],
    byId = Array(cols * rows)
  const owner = new Uint16Array(resolution * resolution)
  const bound = width / 2 - 1e-6
  function at(x, z) {
    x = Math.max(-bound, Math.min(bound, x))
    z = Math.max(-bound, Math.min(bound, z))
    const c0 = Math.round(x / pitch),
      r0 = Math.round(z / (stride * 2)) * 2
    const c1 = Math.floor(x / pitch),
      r1 = Math.floor(z / (stride * 2)) * 2 + 1
    const dx0 = x - c0 * pitch,
      dz0 = z - r0 * stride,
      dx1 = x - (c1 + 0.5) * pitch,
      dz1 = z - r1 * stride
    const odd = dx1 * dx1 + dz1 * dz1 < dx0 * dx0 + dz0 * dz0
    return (halfZ + (odd ? r1 : r0)) * cols + halfX + (odd ? c1 : c0)
  }
  for (let row = -halfZ; row <= halfZ; row++) {
    for (let col = -halfX; col <= halfX - (row & 1); col++) {
      const id = (row + halfZ) * cols + col + halfX
      const h = {
        id,
        number: tiles.length + 1,
        x: (col + (row & 1) * 0.5) * pitch,
        z: row * stride,
        labelX: 0,
        labelZ: 0,
        total: 0,
      }
      tiles.push(h)
      byId[id] = h
    }
  }
  for (let i = 0; i < owner.length; i++) {
    const x = (((i % resolution) + 0.5) / resolution - 0.5) * width,
      z = ((Math.floor(i / resolution) + 0.5) / resolution - 0.5) * width
    const id = at(x, z),
      h = byId[id]
    owner[i] = id
    h.labelX += x
    h.labelZ += z
    h.total++
  }
  for (const h of tiles) {
    h.labelX /= h.total
    h.labelZ /= h.total
  }
  return { pitch, stride, cols, rows, halfX, halfZ, radius: pitch / Math.sqrt(3), tiles, byId, owner, at }
}

export function trackHexes(layout, grid) {
  const counts = new Uint16Array(layout.byId.length)
  // Storing percentages in one byte doubles as a compact GPU texture.
  const percent = new Uint8Array(counts.length)
  let complete = 0
  function countSample(i) {
    const id = layout.owner[i],
      total = layout.byId[id].total
    const current = ++counts[id]
    if (current === total) complete++
    percent[id] = Math.max(1, Math.floor((current * 100) / total))
  }
  function mark(i) {
    if (grid[i]) return false
    grid[i] = 255
    countSample(i)
    return true
  }
  function rebuild() {
    complete = 0
    counts.fill(0)
    percent.fill(0)
    for (let i = 0; i < grid.length; i++) if (grid[i]) countSample(i)
  }
  return {
    counts,
    percent,
    mark,
    rebuild,
    get complete() {
      return complete
    },
  }
}
