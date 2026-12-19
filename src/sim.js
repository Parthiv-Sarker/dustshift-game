import { makeHexLayout, trackHexes } from './hex.js'
// World units in metres. Each dust sample is 50 g, stored once in a shared grid.
export const N = 384,
  W = 96,
  H = W / 2,
  CELLS = N * N,
  SIDE = N / 4,
  FULL = SIDE * SIDE,
  KG = 20
export const hexLayout = makeHexLayout(W, N)
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const field = (i) => String.fromCharCode(65 + (i % 4)) + (1 + (i >> 2))
export const cell = (x, z) =>
  clamp(Math.floor((x + H) * 4), 0, N - 1) + N * clamp(Math.floor((z + H) * 4), 0, N - 1)
export const sector = (i) => Math.floor((i % N) / SIDE) + 4 * Math.floor(i / N / SIDE)
export const toPos = (i) => ({ x: ((i % N) + 0.5) / 4 - H, z: (Math.floor(i / N) + 0.5) / 4 - H })
export const ground = (x, z) =>
  (Math.sin(0.14 * x + 0.08 * z) * 0.62 +
    Math.cos(0.13 * z) * 0.57 +
    Math.sin(0.34 * x - 0.27 * z) * 0.19 +
    Math.sin(0.46 * z + 0.11 * x) * 0.09) *
  clamp((Math.hypot(x, z) - 9) / 13, 0, 1)
export const minerals = ['Basalt', 'Iron sand', 'Silica', 'Water ice'],
  values = [8, 12, 10, 16]
export const ore = new Uint8Array(CELLS)
for (let i = 0; i < CELLS; i++) {
  let { x, z } = toPos(i),
    r =
      Math.sin(x * 0.34 + z * 0.17) +
      Math.sin(0.52 * z + 0.5 * Math.cos(x)) +
      0.6 * Math.cos(0.55 * x - 0.28 * z)
  ore[i] = r > 1.26 ? 3 : r < -1.04 ? 1 : r > 0.45 ? 2 : 0
}
export const tools = [
  ['Pulse brush', 0, 0.85, 41, 6, 'Rotary ceramic bristles'],
  ['Twin cyclone', 75, 1.32, 92, 13, 'Paired vortex nozzles'],
  ['Arc rake', 320, 1.94, 184, 24, 'Wide electrostatic comb'],
  ['Flux cannon', 1100, 2.65, 338, 46, 'High-volume magnetic intake'],
  ['Solar siphon', 3450, 3.6, 580, 82, 'Focused plasma extraction'],
]
export const tech = {
  tank: ['Cargo cells', 55, 5, 'Double base capacity with each level.'],
  drive: ['Suit servos', 95, 3, 'Move 25% faster with every level.'],
  flow: ['Intake turbine', 110, 4, 'Increase collection rate by 40%.'],
  price: ['Spectral sorting', 155, 3, 'Add 25% to the value of shipments.'],
  rover: ['Nomad rover', 430, 1, 'Press V to drive a six-wheel sweeper.'],
  crawler: ['Atlas crawler', 2450, 1, 'A heavier rover with a 9 m intake.'],
  link: ['Auto freight', 1550, 1, 'Ships full tanks from anywhere.'],
  drill: ['Core mapping', 750, 1, 'Drones seek remaining dust twice as fast.'],
}
export const plans = {
  depot: ['Drop station', 135, 0, 8, 'Unload cargo here or fast travel to this pad.'],
  drone: ['Skimmer', 235, 1, 12, 'Hunts dust and sells each load automatically.'],
  solar: ['Solar array', 85, -4, 8, 'Adds 4 MW to the shared grid.'],
  forge: ['Sintering kiln', 385, 2, 1, 'Belts feed all shipments to a kiln for 50% more credits.'],
  press: ['Glass works', 695, 3, 1, 'Refines kiln output for another 50% of base value.'],
  garden: [
    'Biosphere',
    980,
    2,
    3,
    'Restores life to the crater. Requires 12 kg of surveyed ice per dome.',
  ],
}
export const orders = [
  [5, 40, 'First freight'],
  [30, 120, 'Sample return'],
  [100, 300, 'Deep survey'],
  [275, 625, 'Industrial scale'],
  [700, 1300, 'Ice corridor'],
  [1800, 2400, 'Orbital supply'],
  [3800, 4500, 'Colony logistics'],
  [7000, 8500, 'Crater recovery'],
]
export const hub = { type: 'hub', x: -3, z: 3 }
export const blank = (creative = false) => ({
  creative,
  t: 0,
  cash: creative ? 999999 : 0,
  kit: creative ? 4 : 0,
  levels: Object.fromEntries(Object.entries(tech).map(([k, v]) => [k, creative ? v[2] : 0])),
  sites: [{ ...hub }],
  drones: [],
  shipped: 0,
  cleared: 0,
  byZone: Array(16).fill(0),
  samples: [0, 0, 0, 0],
  contract: 0,
  completed: false,
  queue: [],
  seq: 0,
})
export const pilot = (id = 0) => ({
  id,
  x: 1,
  z: 9,
  a: 0,
  pitch: -0.306,
  bag: [0, 0, 0, 0],
  car: 0,
  equip: -1,
})
export const load = (p) => p.bag.reduce((a, b) => a + b, 0)
export const toolIndex = (s, p) => (p.equip < 0 ? s.kit : Math.min(p.equip, s.kit))
export const capacity = (s, p) =>
  KG * (p.car === 2 ? 270 : p.car ? 95 : tools[toolIndex(s, p)][4]) * 2 ** s.levels.tank
export const radius = (s, p) => (p.car === 2 ? 4.5 : p.car ? 2.95 : tools[toolIndex(s, p)][2])
export const count = (s, k) => s.sites.filter((b) => b.type === k).length
export const power = (s) => s.sites.reduce((n, b) => n - (plans[b.type]?.[2] || 0), 2)
export const pads = (s) => s.sites.filter((b) => b.type === 'hub' || b.type === 'depot')
export const nearest = (s, p) => pads(s).sort((a, b) => dist(a, p) - dist(b, p))[0]
export function target(s, p) {
  let t = p.car ? 2.25 : clamp(1.49 / Math.tan(Math.max(0.1, -p.pitch)), 0.48, 4.5)
  return {
    x: clamp(p.x - Math.sin(p.a) * t, -H + 0.1, H - 0.1),
    z: clamp(p.z - Math.cos(p.a) * t, -H + 0.1, H - 0.1),
  }
}
export function price(s, k) {
  if (s.creative) return 0
  if (k === 'tool') return tools[s.kit + 1]?.[1] || 0
  if (Object.hasOwn(tech, k)) return Math.round(tech[k][1] * 2.3 ** s.levels[k])
  if (Object.hasOwn(plans, k)) return Math.round(plans[k][1] * 1.32 ** count(s, k))
  return 0
}
export function block(s, k) {
  if (k === 'tool') return s.kit + 1 >= tools.length ? 'Max level' : ''
  if (Object.hasOwn(tech, k)) {
    if (s.levels[k] >= tech[k][2]) return 'Max level'
    if (k === 'crawler' && !s.levels.rover) return 'Requires Nomad'
    if (k === 'link' && !count(s, 'depot')) return 'Build a drop station'
    if (k === 'drill' && !count(s, 'drone')) return 'Deploy a skimmer'
  } else if (Object.hasOwn(plans, k)) {
    if (count(s, k) >= plans[k][3]) return 'Build limit'
    if (!s.creative && power(s) < plans[k][2]) return 'Add solar power'
    if (k === 'press' && !count(s, 'forge')) return 'Requires kiln'
    if (!s.creative && k === 'garden' && s.samples[3] < 240 * (count(s, k) + 1))
      return 'Survey ' + 12 * (count(s, k) + 1) + ' kg of ice'
  } else return 'Unavailable'
  return ''
}
export function placeOK(s, x, z) {
  return (
    Math.abs(x) < H - 2 &&
    Math.abs(z) < H - 2 &&
    !s.sites.some((b) => dist(b, { x, z }) < (b.type === 'hub' ? 3.95 : 3.8)) &&
    Math.hypot(x + 10, z + 1) > 5 &&
    Math.hypot(x - 10, z + 8) > 4
  )
}
export function create(creative = false) {
  const s = blank(creative),
    grid = new Uint8Array(CELLS),
    hex = trackHexes(hexLayout, grid),
    events = [],
    delta = []
  let cursor = 0
  const tell = (msg, id = -1, fx = 'ok', at = null) => events.push({ msg, id, fx, at })
  function sweep(p, c, r, budget, cap) {
    let left = Math.min(budget, cap - load(p))
    if (left < 1) return
    const q = cell(c.x, c.z),
      u = q % N,
      v = Math.floor(q / N),
      d = Math.ceil(r * 4),
      b = 4 * (c.x + H) - 0.5,
      f = 4 * (c.z + H) - 0.5
    // Grow out from the centre in a square spiral clipped to the circular intake.
    let x = 0,
      y = 0,
      dx = 0,
      dy = -1
    for (let n = 0; n < (2 * d + 1) ** 2 && left > 0; n++) {
      let i = u + x,
        j = v + y,
        h = i + N * j
      if (i >= 0 && j >= 0 && i < N && j < N && !grid[h] && (i - b) ** 2 + (j - f) ** 2 <= 16 * r * r) {
        hex.mark(h)
        delta.push(h)
        left--
        s.cleared++
        p.bag[ore[h]]++
        s.samples[ore[h]]++
        let a = sector(h)
        if (++s.byZone[a] === FULL) {
          s.cash += 650
          tell('Sector ' + field(a) + ' cleared   +650 CR')
        }
      }
      if (x === y || (x < 0 && x === -y) || (x > 0 && x === 1 - y)) {
        let a = dx
        dx = -dy
        dy = a
      }
      x += dx
      y += dy
    }
  }
  function credit(q) {
    s.cash += q.pay
    s.shipped += q.mass
    if (!q.bot) tell('Freight sold   +' + q.pay + ' CR', q.id, 'coin', q.at)
    while (s.contract < orders.length && s.shipped >= orders[s.contract][0] * KG) {
      let [, bonus, title] = orders[s.contract++]
      s.cash += bonus
      tell(title + '   +' + bonus + ' CR', -1, 'reward')
    }
  }
  function ship(p, bot = false) {
    let mass = load(p)
    if (!mass) return
    let stages = s.route === 'raw' ? 0 : count(s, 'forge') + (s.route === 'kiln' ? 0 : count(s, 'press'))
    let pay = Math.ceil(
      (p.bag.reduce((a, v, i) => a + v * values[i], 0) / KG) *
        (1 + s.levels.price * 0.25) *
        (1 + stages * 0.5),
    )
    let q = { id: p.id, bot, mass, pay, at: nearest(s, p), start: s.t, end: s.t + stages * 2 }
    if (stages) {
      s.queue.push(q)
      s.queue.sort((a, b) => a.end - b.end)
      if (!bot) tell('Refining   ' + (mass / KG).toFixed(2) + ' kg', p.id, 'ship', q.at)
    } else credit(q)
    p.bag.fill(0)
  }
  function action(p, { type, k, x, z, index }) {
    const warn = (m) => tell(m, p.id, 'warn')
    if (type === 'route') {
      if (
        !count(s, 'forge') ||
        !['raw', 'kiln', 'glass'].includes(k) ||
        (k === 'glass' && !count(s, 'press'))
      )
        return warn('Research processing first')
      s.route = k
      tell('Freight route changed', -1, 'tap')
      return
    }
    if (type === 'sell') {
      if (!load(p)) return warn('Tank empty · Hold to sweep')
      if (!s.levels.link && dist(p, nearest(s, p)) > 5.2) return warn('Move within 5 m of a drop station')
      ship(p)
      return
    }
    if (type === 'jumpTo') {
      let b = pads(s)[index]
      if (!b || !Number.isInteger(index)) return
      p.x = b.x
      p.z = clamp(b.z + 3, -47.9, 47.9)
      p.a = 0
      p.pitch = -0.36
      tell('Transport complete', p.id, 'warp', { x: p.x, z: p.z })
      return
    }
    if (type === 'car') {
      if (!s.levels.rover) return warn('Research the Nomad in Workshop')
      let mode = s.levels.crawler ? 2 : 1
      if (p.car) mode = 0
      if (load(p) > capacity(s, { ...p, car: mode })) return warn('Unload cargo before leaving')
      p.car = mode
      tell(mode === 2 ? 'Atlas crawler online' : mode ? 'Nomad rover online' : 'On foot', p.id, 'car')
      return
    }
    if (type === 'equip' && Number.isInteger(index) && index >= 0 && index <= s.kit) {
      if (load(p) > capacity(s, { ...p, equip: index })) return warn('Unload cargo before switching')
      p.equip = index === s.kit ? -1 : index
      return
    }
    if (type !== 'buy') return
    let reason = block(s, k),
      bill = price(s, k)
    if (reason) return warn(reason)
    if (s.cash < bill) return warn('Need ' + (bill - s.cash) + ' more CR')
    if (Object.hasOwn(plans, k)) {
      if (!Number.isFinite(x) || !Number.isFinite(z) || !placeOK(s, x, z) || dist({ x, z }, p) > 10)
        return warn('Move to an open building site')
      s.sites.push({ type: k, x, z })
      if (k === 'forge' || k === 'press') s.route = k === 'forge' ? 'kiln' : 'glass'
      if (k === 'drone')
        s.drones.push({ x, z, id: -(s.drones.length + 2), bag: [0, 0, 0, 0], a: 0, goal: null })
    } else if (k === 'tool') {
      s.kit++
      p.equip = -1
    } else s.levels[k]++
    s.cash -= bill
    tell((k === 'tool' ? tools[s.kit][0] : (tech[k] || plans[k])[0]) + ' online', -1, 'reward')
  }
  function seek(b) {
    let cx = cell(b.x, b.z),
      i0 = cx % N,
      j0 = Math.floor(cx / N)
    for (let ring = 1; ring <= 32; ring += 2) {
      for (let j = -ring; j <= ring; j++)
        for (let side = 0; side < 4; side++) {
          let u = i0 + [ring, j, -ring, j][side],
            v = j0 + [j, ring, j, -ring][side],
            h = u + v * N
          if (u >= 0 && v >= 0 && u < N && v < N && !grid[h]) return h
        }
    }
    for (let k = 0; k < CELLS; k++) {
      cursor = (cursor + 1) % CELLS
      if (!grid[cursor]) return cursor
    }
    return null
  }
  function update(dt, players) {
    s.t += dt
    for (let p of players) {
      if (p.down) {
        let rate =
          (p.car === 2 ? 1210 : p.car ? 670 : tools[toolIndex(s, p)][3]) * (1 + 0.4 * s.levels.flow)
        sweep(p, target(s, p), radius(s, p), Math.max(1, Math.round(dt * rate)), capacity(s, p))
      }
      if (s.levels.link && load(p) >= capacity(s, p)) ship(p)
    }
    for (let b of s.drones) {
      if (s.cleared === CELLS) {
        if (load(b)) ship(b, true)
        continue
      }
      if (b.goal == null || grid[b.goal]) b.goal = seek(b)
      if (b.goal == null) continue
      let goal = toPos(b.goal),
        d = Math.max(0.01, dist(goal, b)),
        speed = s.levels.drill ? 5.2 : 2.6
      b.a = Math.atan2(goal.x - b.x, goal.z - b.z)
      b.x += (goal.x - b.x) * Math.min(1, (speed * dt) / d)
      b.z += (goal.z - b.z) * Math.min(1, (speed * dt) / d)
      sweep(b, b, 0.89, Math.ceil(dt * 37 * speed), 520)
      if (load(b) >= 520) ship(b, true)
    }
    while (s.queue.length && s.queue[0].end <= s.t) credit(s.queue.shift())
    if (!s.completed && count(s, 'garden') === 3 && s.cleared >= CELLS * 0.8) {
      s.completed = true
      tell('Atmosphere restored', -1, 'win')
    }
  }
  function save(players) {
    let bits = new Uint8Array(CELLS / 8)
    for (let i = 0; i < CELLS; i++) if (grid[i]) bits[i >> 3] |= 1 << (i & 7)
    return { version: 1, s, bits: Array.from(bits), players }
  }
  function restore(data) {
    if (data.version !== 1 || data.bits?.length !== CELLS / 8 || !data.s?.sites)
      throw Error('Incompatible save')
    Object.assign(s, data.s)
    for (let i = 0; i < CELLS; i++) grid[i] = data.bits[i >> 3] & (1 << (i & 7)) ? 255 : 0
    hex.rebuild()
  }
  return { s, grid, hex, events, delta, update, action, save, restore, ship }
}
