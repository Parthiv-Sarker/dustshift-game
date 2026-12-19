import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export const pi = Math.PI,
  tau = pi * 2
export const vec = (...a) => new T.Vector3(...a)
export const group = (parent, x = 0, y = 0, z = 0) => {
  let g = new T.Group()
  g.position.set(x, y, z)
  parent?.add(g)
  return g
}
export const ivory = 0xf2e7d2,
  orange = 0xff5815,
  dark = 0x262937,
  rubber = 0x181820,
  iron = 0x625c59,
  steel = 0xb6ae9f,
  blue = 0x21394c
const mats = new Map(),
  geos = new Map()
export function mat(c) {
  if (c?.isMaterial) return c
  if (!mats.has(c))
    mats.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        roughness: c === blue ? 0.21 : c === rubber ? 0.96 : 0.53,
        metalness: c === steel || c === iron ? 0.5 : 0.19,
      }),
    )
  return mats.get(c)
}
export const glow = (c) => new T.MeshBasicMaterial({ color: c })
export const cyan = glow(0x73f5ff),
  led = glow(0xfff8da),
  tail = glow(0xff3005),
  amber = glow(0xffae26)
function mesh(g, geo, c, x, y, z, rx = 0, ry = 0, rz = 0) {
  let o = new T.Mesh(geo, mat(c))
  o.position.set(x, y, z)
  o.rotation.set(rx, ry, rz)
  o.castShadow = o.receiveShadow = true
  g.add(o)
  return o
}
const geo = (k, f) => {
  if (!geos.has(k)) geos.set(k, f())
  return geos.get(k)
}
export function box(g, c, x, y, z, w, h, d, r = 0, rx = 0, ry = 0, rz = 0) {
  let b = r
    ? geo([w, h, d, r].join(), () => new RoundedBoxGeometry(w, h, d, 1, r))
    : geo('box', () => new T.BoxGeometry())
  let m = mesh(g, b, c, x, y, z, rx, ry, rz)
  if (!r) m.scale.set(w, h, d)
  return m
}
export function cyl(g, c, x, y, z, r, h, n = 16, rx = 0, rz = 0, rt = 1) {
  let m = mesh(
    g,
    geo('c' + n + ',' + rt, () => new T.CylinderGeometry(rt, 1, 1, n)),
    c,
    x,
    y,
    z,
    rx,
    0,
    rz,
  )
  m.scale.set(r, h, r)
  return m
}
export function rod(g, c, a, b, r, n = 10) {
  let d = vec(...b).sub(vec(...a)),
    v = vec(...a).addScaledVector(d, 0.5),
    m = cyl(g, c, ...v, r, d.length(), n)
  m.quaternion.setFromUnitVectors(vec(0, 1, 0), d.normalize())
  return m
}
export function pipe(g, c, points, r) {
  return mesh(
    g,
    new T.TubeGeometry(new T.CatmullRomCurve3(points.map((a) => vec(...a))), 20, r, 8),
    c,
    0,
    0,
    0,
  )
}
export function ball(g, c, x, y, z, r) {
  let m = mesh(
    g,
    geo('ball', () => new T.SphereGeometry(1, 24, 16)),
    c,
    x,
    y,
    z,
  )
  m.scale.setScalar(r)
  return m
}
export function stamp(g, txt, x, y, z, w, h, color = '#242326', ry = pi) {
  let k = 'txt' + txt + color
  if (!mats.has(k)) {
    let canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 128
    let ctx = canvas.getContext('2d')
    ctx.fillStyle = color
    ctx.font = '900 110px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(txt, 256, 104, 505)
    let map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    mats.set(k, new T.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.3, roughness: 0.6 }))
  }
  return mesh(g, new T.PlaneGeometry(w, h), mats.get(k), x, y, z, 0, ry)
}
// Batch rigid components by surface material.
export function fuse(g) {
  let batches = new Map()
  for (let m of [...g.children]) {
    if (!m.isMesh) continue
    m.updateMatrix()
    let b = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    b.applyMatrix4(m.matrix)
    if (!batches.has(m.material)) batches.set(m.material, [])
    batches.get(m.material).push(b)
    g.remove(m)
  }
  for (let [material, parts] of batches) {
    let m = mesh(g, mergeGeometries(parts), material, 0, 0, 0)
    for (let b of parts) b.dispose()
    m.castShadow = !material.isMeshBasicMaterial
  }
  return g
}
let wheel, bigWheel
function tire(detail) {
  let g = group()
  cyl(g, rubber, 0, 0, 0, 0.495, 0.45, 32, 0, pi / 2)
  for (let side of [-1, 1]) {
    cyl(g, rubber, 0.235 * side, 0, 0, 0.455, 0.075, 32, 0, pi / 2)
    cyl(g, iron, 0.271 * side, 0, 0, 0.335, 0.025, 24, 0, pi / 2)
    cyl(g, dark, 0.287 * side, 0, 0, 0.29, 0.032, 24, 0, pi / 2)
    cyl(g, steel, 0.302 * side, 0, 0, 0.2, 0.052, 12, 0, pi / 2)
    cyl(g, orange, 0.33 * side, 0, 0, 0.134, 0.065, 12, 0, pi / 2)
    cyl(g, dark, 0.365 * side, 0, 0, 0.07, 0.016, 8, 0, pi / 2)
    for (let j = 0; j < 8; j++) {
      let a = (j * tau) / 8
      cyl(g, steel, 0.31 * side, 0.249 * Math.sin(a), 0.249 * Math.cos(a), 0.024, 0.03, 6, 0, pi / 2)
    }
  }
  for (let j = 0; j < 24; j++) {
    let a = (j * tau) / 24
    for (let side of [-1, 1]) {
      let m = box(
        g,
        0x2c292a,
        0.128 * side,
        0.5 * Math.cos(a),
        0.5 * Math.sin(a),
        0.26,
        0.074,
        0.083,
        0,
        a,
        -0.28 * side,
      )
      if (detail)
        box(
          g,
          0x29272a,
          0.249 * side,
          0.431 * Math.cos(a),
          0.431 * Math.sin(a),
          0.065,
          0.148,
          0.071,
          0,
          a,
          -0.12 * side,
        )
    }
  }
  return fuse(g)
}
export function rover(big = false, detail = false) {
  let g = group(),
    body = group(g),
    paint = big ? 0xeac545 : orange
  box(body, dark, 0, 0.8, 0, 1.95, 0.52, 3.45, 0.11)
  box(body, ivory, 0, 1.14, 0.15, 2.06, 0.54, 3.2, 0.12)
  box(body, paint, 0, 1.38, 0.29, 2.12, 0.31, 2.83, 0.08)
  box(body, dark, 0, 1.55, -0.43, 1.77, 0.18, 1.63, 0.06)
  box(body, ivory, 0, 1.97, -0.39, 1.79, 0.96, 1.73, 0.16)
  box(body, blue, 0, 2.033, -0.62, 1.839, 0.71, 1.46, 0.13)
  box(body, 0x101b25, 0, 2.02, -1.31, 1.56, 0.61, 0.12, 0.06, -0.12)
  box(body, ivory, 0, 2.443, -0.46, 1.931, 0.146, 1.91, 0.07)
  box(body, dark, 0, 2.53, -0.52, 1.74, 0.055, 1.45)
  box(body, paint, 0, 1.53, -1.388, 1.93, 0.19, 0.27, 0.045)
  box(body, ivory, 0, 1.154, -1.539, 1.81, 0.49, 0.38, 0.064)
  box(body, dark, 0, 0.825, -1.77, 2.18, 0.17, 0.25, 0.045)
  box(body, dark, 0, 1.17, -1.735, 0.8, 0.27, 0.04)
  for (let i = 0; i < 6; i++) box(body, iron, 0, 1.06 + i * 0.043, -1.76, 0.77, 0.012, 0.05)
  for (let side of [-1, 1]) {
    let q = side
    rod(body, ivory, [0.82 * q, 1.68, -1.35], [0.82 * q, 2.42, -1.23], 0.056)
    rod(body, dark, [0.9 * q, 1.7, -0.58], [0.9 * q, 2.41, -0.58], 0.036)
    box(body, iron, 0.932 * q, 2.27, -0.91, 0.04, 0.065, 0.55)
    box(body, dark, 0.671 * q, 1.186, -1.743, 0.417, 0.211, 0.085, 0.025)
    for (let i = -1; i <= 1; i++) box(body, led, 0.671 * q + i * 0.12, 1.19, -1.79, 0.09, 0.127, 0.016)
    box(body, paint, 1.051 * q, 1.25, 0.87, 0.17, 0.43, 1.57, 0.033)
    box(body, ivory, 1.125 * q, 1.315, 0.86, 0.06, 0.47, 0.76, 0.026)
    stamp(body, 'M • 03', q * 1.16, 1.325, 0.86, 0.69, 0.212, '#171d22', (q * pi) / 2)
    box(body, ivory, q * 1.219, 1.245, -1.18, 0.649, 0.1, 0.806, 0.042, 0.04)
    box(body, paint, q * 1.219, 1.275, -1.172, 0.669, 0.097, 0.23, 0.022)
    box(body, ivory, q * 1.219, 1.256, 1.346, 0.649, 0.094, 0.872, 0.041)
    box(body, tail, q * 0.75, 1.22, 1.777, 0.37, 0.115, 0.054)
    for (let z of [-1.24, 0, 1.24]) {
      rod(body, iron, [q * 0.66, 0.99, z - 0.31], [q * 1.26, 0.545, z], 0.101)
      rod(body, steel, [q * 0.98, 1.29, z + 0.26], [q * 1.17, 0.57, z - 0.12], 0.069)
      let w = detail ? (bigWheel ??= tire(true)) : (wheel ??= tire(false))
      let a = w.clone()
      a.position.set(q * 1.284, 0.545, z)
      a.name = 'wheel'
      g.add(a)
    }
    for (let i = 0; i < 8; i++) box(body, iron, q * 1.076, 1.43, -0.21 + 0.054 * i, 0.04, 0.134, 0.022)
    cyl(body, dark, q * 0.624, 1.868, 1.111, 0.31, 1.005, 24, pi / 2)
    cyl(body, ivory, q * 0.624, 1.868, 1.111, 0.32, 0.771, 24, pi / 2)
    for (let f of [0.847, 1.372]) cyl(body, paint, q * 0.624, 1.868, f, 0.334, 0.101, 24, pi / 2)
    pipe(
      body,
      dark,
      [
        [q * 0.865, 1.49, 0.516],
        [q * 0.939, 2.19, 0.61],
        [q * 0.904, 2.227, 1.587],
        [q * 0.804, 1.5, 1.658],
      ],
      0.039,
    )
    box(body, dark, q * 0.575, 2.55, -1.21, 0.63, 0.138, 0.152, 0.03)
    for (let j = 0; j < 5; j++) box(body, led, q * (0.34 + j * 0.119), 2.552, -1.29, 0.09, 0.082, 0.019)
    rod(body, dark, [q * 0.884, 2.361, 0.288], [q * 0.987, 3.081 + q * 0.273, 0.436], 0.015)
    cyl(body, paint, q * 0.977, 3.08 + q * 0.273, 0.43, 0.024, 0.098)
    rod(body, steel, [q * 0.596, 0.85, -1.49], [q * 0.959, 0.416, -2.113], 0.068)
    rod(body, iron, [q * 0.865, 0.75, -1.635], [q * 1.333, 0.386, -2.221], 0.079)
  }
  cyl(body, iron, 0.48, 2.73, 0.22, 0.072, 0.44)
  box(body, ivory, 0.48, 2.984, 0.22, 0.582, 0.288, 0.34, 0.06)
  box(body, dark, 0.48, 2.988, 0.029, 0.486, 0.205, 0.09, 0.045)
  for (let x of [0.337, 0.624]) cyl(body, blue, x, 2.99, -0.033, 0.083, 0.09, 16, pi / 2)
  cyl(body, dark, -0.71, 2.585, 0.098, 0.121, 0.118)
  cyl(body, amber, -0.71, 2.704, 0.098, 0.092, 0.137)
  box(body, steel, 0, 0.331, -2.225, 3.118, 0.204, 0.426, 0.062)
  box(body, paint, 0, 0.482, -2.253, 3.159, 0.179, 0.531, 0.055)
  for (let i = -6; i <= 6; i++)
    box(body, dark, i * 0.22, 0.482, -2.522, 0.091, 0.162, 0.019, 0, 0, 0, -0.45)
  for (let side of [-1, 1]) {
    let o = group(g, side * 1.435, 0.202, -2.317)
    o.name = 'brush'
    cyl(o, dark, 0, 0.016, 0, 0.562, 0.16, 32)
    cyl(o, paint, 0, 0.095, 0, 0.574, 0.058, 32)
    cyl(o, iron, 0, 0.158, 0, 0.311, 0.102, 24)
    for (let j = 0; j < 32; j++) {
      let a = (tau * j) / 32
      box(
        o,
        rubber,
        Math.cos(a) * 0.523,
        -0.086,
        Math.sin(a) * 0.523,
        0.185,
        0.195,
        0.067,
        0,
        0,
        -a + 0.36,
      )
    }
    fuse(o)
  }
  fuse(body)
  return g
}
export function base() {
  let g = group()
  cyl(g, iron, 0, 0.099, 0, 2.25, 0.25, 12)
  cyl(g, ivory, 0, 0.24, 0, 2.1, 0.097, 12)
  cyl(g, dark, 0, 0.321, 0, 1.769, 0.082, 12)
  cyl(g, orange, 0, 0.396, 0, 1.55, 0.111, 16)
  for (let i = 0; i < 4; i++) {
    let t = (tau * i) / 4,
      x = 1.31 * Math.sin(t),
      z = 1.31 * Math.cos(t)
    box(g, dark, x, 1.29, z, 0.293, 1.72, 0.293, 0.041)
    box(g, ivory, x, 1.489, z, 0.321, 1.057, 0.313, 0.039)
    box(g, cyan, x, 2.137, z, 0.243, 0.19, 0.243)
  }
  cyl(g, steel, 0, 1.084, 0, 1.108, 1.39, 16)
  cyl(g, dark, 0, 1.527, 0, 1.123, 0.436)
  cyl(g, cyan, 0, 1.77, 0, 1.127, 0.072)
  cyl(g, ivory, 0, 1.967, 0, 1.16, 0.272)
  cyl(g, iron, 0, 2.183, 0, 0.991, 0.139)
  box(g, dark, 0, 1.162, 1.498, 1.434, 1.137, 0.562, 0.07)
  box(g, orange, 0, 1.254, 1.793, 1.29, 0.929, 0.12, 0.03)
  box(g, dark, 0, 1.294, 1.872, 1.125, 0.601, 0.07, 0.04)
  stamp(g, 'FREIGHT', 0, 1.318, 1.928, 1.052, 0.251, '#74fbff', 0)
  for (let q of [-1, 1]) {
    rod(g, iron, [1.713 * q, 0, -0.273], [1.713 * q, 3.82, -0.273], 0.045)
    cyl(g, led, 1.713 * q, 3.6, -0.273, 0.071, 0.53)
  }
  return fuse(g)
}
export function habitat() {
  let g = group()
  box(g, dark, 0, 0.21, 0, 6.7, 0.53, 4.14, 0.102)
  box(g, ivory, 0, 1.984, 0, 6.769, 3.35, 4.61, 0.57)
  for (let x of [-2.8, -0.922, 0.922, 2.8]) box(g, iron, x, 1.93, 0, 0.114, 3.55, 4.686, 0.055)
  for (let x of [-1.828, 1.828]) {
    box(g, blue, x, 2.278, 2.296, 1.57, 0.883, 0.186, 0.086)
    box(g, orange, x, 1.41, 2.326, 1.73, 0.228, 0.121)
    box(g, led, x, 2.955, 2.33, 1.44, 0.044, 0.059)
  }
  box(g, dark, 0, 1.6, 2.473, 1.726, 2.962, 0.63, 0.11)
  box(g, orange, 0, 1.512, 2.757, 1.511, 2.634, 0.45, 0.093)
  box(g, iron, 0, 1.527, 2.969, 1.275, 2.399, 0.122, 0.046)
  stamp(g, 'A R E S', 0, 2.105, 3.04, 1.172, 0.29, '#fffade', 0)
  for (let j = 0; j < 3; j++) box(g, steel, 0, 0.244 - j * 0.083, 3.25 + j * 0.33, 1.912, 0.149, 0.38)
  box(g, dark, -1.65, 3.783, -0.694, 2.12, 0.41, 1.62, 0.095)
  rod(g, iron, [1.63, 3.62, 0.021], [1.63, 7.302, 0.021], 0.052)
  for (let i = 0; i < 4; i++) box(g, steel, 1.63, 6.213 + i * 0.23, 0, 1.06, 0.03, 0.08)
  cyl(g, tail, 1.63, 7.33, 0, 0.083, 0.135)
  cyl(g, iron, -1.52, 4.258, 0, 0.094, 1.193)
  cyl(g, ivory, -1.48, 4.87, 0.051, 0.328, 0.564, 32, 0.718, -0.46, 3.48)
  rod(g, dark, [-1.48, 4.61, 0.051], [-0.845, 5.917, 1.076], 0.041)
  return fuse(g)
}
export function panel() {
  let g = group()
  cyl(g, iron, 0, 0.865, 0, 0.156, 2.15)
  box(g, steel, 0, 1.942, 0, 3.267, 0.128, 2.21, 0, 0.441)
  for (let i = -2; i <= 2; i++)
    for (let j = -1; j <= 1; j++)
      box(g, 0x213653, i * 0.631, 2.021 - j * 0.29, j * 0.621, 0.6, 0.083, 0.645, 0, 0.441)
  return fuse(g)
}
export function station(type) {
  if (type === 'hub') return base()
  if (type === 'solar') return panel()
  let g = group()
  cyl(g, iron, 0, 0.089, 0, 1.589, 0.251, 12)
  if (type === 'garden') {
    cyl(g, ivory, 0, 0.364, 0, 1.56, 0.339)
    const glass = new T.MeshStandardMaterial({
      color: 0x7fffe4,
      transparent: true,
      opacity: 0.32,
      metalness: 0.32,
      roughness: 0.15,
    })
    let dome = new T.SphereGeometry(1.45, 24, 14, 0, tau, 0, pi / 2)
    mesh(g, dome, glass, 0, 0.543, 0)
    let wire = new T.LineSegments(
      new T.WireframeGeometry(new T.IcosahedronGeometry(1.47, 1)),
      new T.LineBasicMaterial({ color: 0x8ac9ae }),
    )
    wire.position.y = 0.56
    g.add(wire)
    for (let i = 0; i < 38; i++) {
      let a = i * 2.4,
        r = Math.sqrt(i / 38) * 1.21
      ball(
        g,
        [0x578e41, 0xa2ce54, 0x387f44][i % 3],
        Math.sin(a) * r,
        0.71,
        Math.cos(a) * r,
        0.179,
      ).scale.y = 0.539 - r * 0.16
    }
  } else {
    let h = type === 'drone' ? 0.539 : type === 'depot' ? 1.5 : 2.21
    box(g, ivory, 0, h / 2 + 0.184, 0, 1.953, h, 1.853, 0.139)
    box(g, type === 'press' ? 0x519ada : orange, 0, h + 0.141, 0, 2.053, 0.278, 1.931, 0.055)
    for (let q of [-1, 1]) {
      box(g, dark, 0, h * 0.6 + 0.1, q * 0.93, 1.7, h * 0.49, 0.054)
      box(g, cyan, 0, h * 0.58 + 0.16, q * 0.962, 1.441, 0.076, 0.059)
    }
    if (type === 'forge' || type === 'press')
      for (let x of [-0.62, 0.62]) {
        cyl(g, iron, x, h + 0.81, 0, 0.263, 1.37)
        cyl(g, orange, x, h + 1.276, 0, 0.29, 0.198)
      }
    else cyl(g, cyan, 0, h + 0.328, 0, 0.695, 0.087)
  }
  return fuse(g)
}
export function robot() {
  let g = group()
  cyl(g, dark, 0, 0.069, 0, 0.502, 0.17)
  cyl(g, ivory, 0, 0.178, 0, 0.47, 0.174, 16, 0, 0, 0.79)
  cyl(g, orange, 0, 0.267, 0, 0.361, 0.063)
  box(g, cyan, 0, 0.16, 0.451, 0.343, 0.067, 0.081)
  return fuse(g)
}
export function human() {
  let g = group()
  box(g, ivory, 0, 1.042, 0, 0.561, 0.695, 0.386, 0.083)
  box(g, orange, 0, 1.053, 0.244, 0.478, 0.614, 0.24, 0.04)
  ball(g, ivory, 0, 1.596, 0, 0.283)
  ball(g, blue, 0, 1.608, -0.1, 0.227)
  for (let q of [-1, 1]) {
    cyl(g, ivory, q * 0.142, 0.434, 0, 0.127, 0.728)
    cyl(g, iron, q * 0.142, 0.106, 0, 0.127, 0.184)
    cyl(g, ivory, q * 0.345, 1.08, 0, 0.119, 0.581, 12, 0.51)
    cyl(g, orange, q * 0.345, 1.11, 0, 0.127, 0.097)
  }
  return fuse(g)
}
export function nozzle(t) {
  let g = group(),
    b = group(g),
    color = [orange, 0xf1a823, 0x54c9e1, 0xf16036, 0xafe65a][t]
  box(b, dark, 0, -0.174, 0.285, 0.118, 0.372, 0.152, 0.021, -0.32)
  cyl(b, dark, 0, 0, 0, 0.177, 0.788, 16, pi / 2)
  cyl(b, ivory, 0, 0, 0.117, 0.199, 0.482, 12, pi / 2)
  cyl(b, color, 0, 0, 0.308, 0.21, 0.098, 12, pi / 2)
  cyl(b, dark, 0, 0, 0.389, 0.183, 0.108, 16, pi / 2)
  cyl(b, iron, 0, 0, 0.446, 0.135, 0.039, 16, pi / 2)
  for (let i = 0; i < 5; i++) box(b, rubber, 0, -0.08 + i * 0.04, 0.469, 0.183, 0.018, 0.023)
  box(b, color, 0, 0.143, 0.024, 0.268, 0.126, 0.433, 0.035)
  box(b, dark, 0, 0.203, 0.147, 0.214, 0.081, 0.213, 0.02, 0.23)
  box(b, blue, 0, 0.241, 0.155, 0.19, 0.016, 0.171, 0.005, 0.23)
  for (let i = 0; i < 7; i++) box(b, cyan, -0.073 + i * 0.024, 0.253, 0.154, 0.014, 0.009, 0.084, 0, 0.23)
  stamp(b, 'A • 0' + (t + 1), -0.199, 0.013, 0.086, 0.237, 0.086, '#282830', -pi / 2)
  for (let side of [-1, 1]) {
    pipe(
      b,
      iron,
      [
        [0.132 * side, 0.047, 0.386],
        [0.25 * side, 0.079, 0.191],
        [0.24 * side, 0.066, -0.104],
        [0.15 * side, 0.066, -0.201],
      ],
      0.016,
    )
    box(b, dark, 0.142 * side, -0.083, -0.088, 0.081, 0.052, 0.365)
  }
  cyl(b, steel, 0, 0, -0.385, 0.11, 0.447, 16, pi / 2)
  for (let j = 0; j < 6; j++) cyl(b, dark, 0, 0, -0.269 - j * 0.048, 0.131, 0.024, 16, pi / 2)
  let w = 0.522 + t * 0.111
  box(b, dark, 0, 0, -0.636, w, 0.157, 0.231, 0.038)
  box(b, color, 0, 0.041, -0.665, w + 0.021, 0.088, 0.16, 0.021)
  box(b, cyan, 0, 0.01, -0.514, w * 0.76, 0.028, 0.012)
  for (let q of [-1, 1]) box(b, ivory, q * w * 0.486, 0.013, -0.624, 0.065, 0.201, 0.267, 0.019)
  for (let j = 0; j < 18; j++)
    box(b, iron, (j / 17 - 0.5) * w * 0.83, -0.116, -0.601, 0.014, 0.09, 0.121, 0, 0.031)
  cyl(b, rubber, 0, -0.229, 0.343, 0.137, 0.166, 12, pi / 2)
  cyl(b, ivory, 0.028, -0.244, 0.598, 0.164, 0.429, 12, pi / 2)
  cyl(b, color, 0.013, -0.232, 0.458, 0.174, 0.056, 12, pi / 2)
  fuse(b)
  return g
}
