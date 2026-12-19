import { mkdtempSync, cpSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import assert from 'node:assert/strict'
import { create } from './src/sim.js'
const cwd = mkdtempSync(join(tmpdir(), 'dustshift-'))
cpSync('dist', join(cwd, 'dist'), { recursive: true })
cpSync('crew.cjs', join(cwd, 'crew.cjs'))
const base = '127.0.0.1:43129',
  origin = 'http://' + base
const child = spawn(process.execPath, ['crew.cjs'], { cwd, env: { ...process.env, PORT: '43129' } })
child.stderr.pipe(process.stderr)
const timeout = setTimeout(() => {
  child.kill()
  throw Error('Timed out')
}, 24000)
let sockets = []
async function attach() {
  let ws = new WebSocket('ws://' + base + '/crew', { origin })
  sockets.push(ws)
  let msg = JSON.parse((await once(ws, 'message'))[0])
  ws.id = msg.id
  ws.world = create()
  ws.world.restore(msg.init)
  ws.on('message', (raw) => {
    ws.latest = JSON.parse(raw)
    for (const i of ws.latest.delta) ws.world.hex.mark(i)
  })
  return ws
}
const tick = (ms) => new Promise((r) => setTimeout(r, ms))
try {
  await once(child.stdout, 'data')
  assert.ok((await (await fetch(origin)).text()).includes('Mars Reclamation'))
  let a = await attach(),
    b = await attach()
  let pose = { type: 'pose', x: 1, z: 7, a: 0, pitch: -0.4, down: true }
  for (let ws of [a, b]) ws.send(JSON.stringify(pose))
  await tick(1200)
  assert.equal(a.latest.players.length, 2)
  let total = a.latest.players.reduce((v, p) => v + p.bag.reduce((a, b) => a + b), 0)
  assert.equal(total, a.latest.s.cleared)
  assert.equal(a.latest.s.cleared, b.latest.s.cleared)
  assert.ok(total > 25 && total < 50)
  for (let ws of [a, b]) {
    ws.send(JSON.stringify({ ...pose, x: -3, z: 6, down: false }))
    ws.send(JSON.stringify({ type: 'sell' }))
  }
  await tick(300)
  assert.equal(a.latest.s.shipped, total)
  assert.equal(a.latest.s.cash, b.latest.s.cash)
  assert.deepEqual(a.world.hex.counts, b.world.hex.counts)
  assert.equal(
    a.world.hex.counts.reduce((x, y) => x + y, 0),
    total,
  )
  assert.ok(a.world.hex.percent.some((x) => x > 0))
  for (let i = 2; i < 16; i++) await attach()
  await tick(300)
  assert.equal(b.latest.players.length, 16)
  assert.deepEqual(sockets[15].world.hex.percent, a.world.hex.percent)
  console.log('Late join and live crew hex percentages match.')
  let c = new WebSocket('ws://' + base + '/crew', { origin })
  assert.equal((await once(c, 'close'))[0], 4001)
  console.log('Peer movement, shared grid, credits and 16 connections passed. Extra client refused.')
} finally {
  for (let ws of sockets) ws.close()
  child.kill()
  if (child.exitCode === null) await once(child, 'exit')
  clearTimeout(timeout)
  rmSync(cwd, { recursive: true, force: true })
}
