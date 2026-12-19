import assert from 'node:assert/strict'
import {
  create,
  hexLayout,
  toPos,
  pilot,
  capacity,
  load,
  CELLS,
  KG,
  count,
  power,
  tools,
  price,
  target,
  ground,
  pads,
  cell,
  dist,
  nearest,
} from './src/sim.js'
// Every sample has a unique tile, including all clipped edge tiles. Match
// the two-dimensional texel address used in the terrain shader.
const { tiles, byId, owner, pitch, stride, cols, halfX, halfZ } = hexLayout
assert.equal(tiles.length, 821)
assert.equal(
  tiles.reduce((sum, t) => sum + t.total, 0),
  CELLS,
)
for (const h of tiles) {
  assert.ok(h.total > 0)
  assert.equal(hexLayout.at(h.x, h.z), h.id)
  assert.equal(hexLayout.at(h.labelX, h.labelZ), h.id)
  const u = Math.floor(h.x / pitch + 0.001) + halfX
  const v = Math.floor(h.z / stride + 0.001) + halfZ
  assert.equal(h.id, u + v * cols)
}
const sampleTest = create()
for (let i = 0; i < CELLS; i++) {
  const pos = toPos(i),
    id = owner[i],
    t = byId[id]
  assert.equal(id, hexLayout.at(pos.x, pos.z))
  const dx = Math.abs(pos.x - t.x),
    dz = Math.abs(pos.z - t.z)
  assert.ok(Math.max(dx, dx * 0.5 + (dz * Math.sqrt(3)) / 2) <= pitch / 2 + 1e-6)
  assert.equal(sampleTest.hex.mark(i), true)
  assert.equal(sampleTest.hex.mark(i), false)
  const percent = sampleTest.hex.percent[id]
  assert.equal(percent === 100, sampleTest.hex.counts[id] === t.total)
}
assert.equal(sampleTest.hex.complete, tiles.length)
console.log('All 821 tiles validated, including boundaries and repeated samples.')
const sim = create(),
  { s } = sim,
  a = pilot(),
  b = pilot(2)
const tick = (n, ps = [a]) => {
  while (n--) sim.update(0.05, ps)
}
a.down = b.down = true
tick(25, [a, b])
assert.equal(s.cleared, load(a) + load(b))
assert.ok(s.cleared > 25 && s.cleared < 45)
let both = s.cleared
tick(20, [a, b])
assert.equal(s.cleared, both)
console.log('Shared patch counted once', both)
for (let i = 0; i < 7; i++) {
  a.x += 1.62
  tick(22)
}
assert.equal(load(a), capacity(s, a))
sim.action(a, { type: 'sell' })
assert.equal(s.cash, 0)
sim.action(a, { type: 'jumpTo', index: 0 })
sim.action(a, { type: 'sell' })
assert.equal(load(a), 0)
assert.equal(s.contract, 1)
assert.ok(s.cash >= 88)
let before = s.cash
sim.action(a, { type: 'buy', k: 'tool' })
assert.equal(s.kit, 1)
assert.equal(s.cash, before - tools[1][1])
console.log('First shipment, bonus, unlock', before)
let data = JSON.parse(JSON.stringify(sim.save([a])))
let saved = create()
saved.restore(data)
assert.deepEqual(saved.grid, sim.grid)
assert.deepEqual(saved.hex.counts, sim.hex.counts)
assert.deepEqual(saved.hex.percent, sim.hex.percent)
assert.equal(saved.hex.complete, sim.hex.complete)
assert.equal(
  saved.hex.counts.reduce((n, i) => n + i, 0),
  sim.s.cleared,
)
const duplicate = create()
for (const i of sim.delta) duplicate.hex.mark(i)
for (const i of sim.delta) duplicate.hex.mark(i)
assert.deepEqual(duplicate.hex.percent, sim.hex.percent)
assert.deepEqual(duplicate.hex.counts, sim.hex.counts)
assert.ok(sim.hex.percent.some((p) => p > 0 && p < 100))
assert.deepEqual(saved.s, s)
console.log('Save round trip OK')
s.cash = 500000
function build(k, x, z) {
  a.x = x
  a.z = z + 4
  sim.action(a, { type: 'buy', k, x, z })
}
a.down = false
build('drone', 0, -6)
assert.equal(s.drones.length, 1)
build('forge', 5, -6)
assert.equal(count(s, 'forge'), 0)
build('solar', 5, -6)
assert.equal(power(s), 5)
build('forge', 0, -12)
build('press', 6, -12)
assert.equal(power(s), 0)
a.bag[0] = 20
sim.action(a, { type: 'jumpTo', index: 0 })
sim.action(a, { type: 'sell' })
assert.equal(s.queue.length, 1)
assert.equal(s.queue[0].pay, 16)
tick(85)
assert.equal(s.shipped, 140)
assert.ok(s.cleared > 250)
a.down = false
for (let k of ['rover', 'crawler']) sim.action(a, { type: 'buy', k })
sim.action(a, { type: 'car' })
assert.equal(a.car, 2)
sim.action(a, { type: 'car' })
assert.equal(a.car, 0)
build('depot', 22, 22)
sim.action(a, { type: 'jumpTo', index: 1 })
assert.equal(a.x, 22)
sim.action(a, { type: 'buy', k: 'link' })
assert.equal(s.levels.link, 1)
console.log('Research, travel, power, belt and drone payouts OK')
for (let x of [-42, -36, -30, -24]) build('solar', x, 0)
for (let i = 0; i < 6; i++) build('drone', i * 7 - 21, 25)
sim.action(a, { type: 'buy', k: 'drill' })
for (let j = 0; j < 1200 && s.cleared < CELLS; j++) tick(20)
console.log('Endgame', s.cleared, CELLS, Math.round(s.t), 'seconds elapsed')
assert.equal(s.cleared, CELLS)
assert.equal(sim.hex.complete, tiles.length)
assert.ok(tiles.every((t) => sim.hex.percent[t.id] === 100))
for (let x of [-42, -36, -30]) build('garden', x, 7)
tick(200)
assert.equal(s.completed, true)
assert.equal(s.contract, 8)
assert.equal(s.shipped + load(b), CELLS + 20)
assert.equal(
  s.samples.reduce((a, b) => a + b, 0),
  CELLS,
)
assert.equal(
  s.byZone.reduce((a, b) => a + b, 0),
  CELLS,
)
console.log('All sites cleared, all shipments balanced and restoration won')
// Exercise sandbox placement from spawn and all three production routes.
const extra = create(true),
  q = pilot()
const deploy = (k, x, z) => extra.action(q, { type: 'buy', k, x, z })
deploy('forge', 1, 4.25)
assert.equal(count(extra.s, 'forge'), 1)
deploy('press', 6, 5)
assert.equal(count(extra.s, 'press'), 1)
for (const [k, expect, delay] of [
  ['glass', 28, 4],
  ['kiln', 21, 2],
  ['raw', 14, 0],
]) {
  extra.action(q, { type: 'route', k })
  let before = extra.s.cash
  q.bag[0] = 20
  extra.action(q, { type: 'sell' })
  if (delay) assert.equal(extra.s.cash, before)
  for (let i = 0; i < delay * 20 + 1; i++) extra.update(0.05, [q])
  assert.equal(extra.s.cash, before + expect)
}
console.log('Creative build and routing checks passed')
