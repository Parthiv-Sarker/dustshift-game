// Optional LAN host. Single expedition per process, authoritative terrain and economy.
import http from 'node:http'
import os from 'node:os'
import fs from 'node:fs'
import { WebSocketServer } from 'ws'
import { create, pilot, clamp, load } from './sim.js'
const port = Number(process.env.PORT) || 4173
const html = fs.readFileSync('dist/Dustshift.html')
const sim = create(),
  peers = new Map()
let next = 1,
  frames = 0
const saveFile = 'crew-save.json'
if (fs.existsSync(saveFile)) sim.restore(JSON.parse(fs.readFileSync(saveFile, 'utf8')))
const server = http.createServer((req, res) => {
  if (req.method !== 'GET' || !['/', '/index.html', '/Dustshift.html'].includes(req.url.split('?')[0])) {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(html)
})
const socket = new WebSocketServer({
  server,
  path: '/crew',
  maxPayload: 2048,
  perMessageDeflate: false,
  verifyClient: ({ origin, req }) => origin === 'http://' + req.headers.host,
})
function send(ws, payload) {
  if (ws.readyState === 1 && ws.bufferedAmount < 2e6) ws.send(payload)
  else ws.terminate()
}
socket.on('connection', (ws) => {
  if (peers.size >= 16) {
    ws.close(4001, 'Room full')
    return
  }
  let p = pilot(next++)
  peers.set(ws, p)
  p.x += ((p.id - 1) % 4) * 0.97
  p.z += Math.floor(((p.id - 1) % 16) / 4)
  send(ws, JSON.stringify({ id: p.id, init: sim.save([...peers.values()]) }))
  let quota = 90,
    stamp = Date.now()
  ws.on('message', (raw) => {
    let now = Date.now()
    quota = Math.min(90, quota + (now - stamp) * 0.04)
    stamp = now
    if (--quota < 0) return
    let m
    try {
      m = JSON.parse(raw)
    } catch {
      return
    }
    if (!m || typeof m !== 'object') return
    if (m.type === 'pose') {
      if (![m.x, m.z, m.a, m.pitch].every(Number.isFinite)) return
      p.x = clamp(m.x, -48, 48)
      p.z = clamp(m.z, -48, 48)
      p.a = m.a % (Math.PI * 2)
      p.pitch = clamp(m.pitch, -1.48, 1.27)
      p.down = !!m.down
    } else if (typeof m.type === 'string' && (!('k' in m) || typeof m.k === 'string')) sim.action(p, m)
  })
  ws.on('error', () => ws.terminate())
  ws.on('close', () => {
    if (load(p)) sim.ship(p, true)
    peers.delete(ws)
    persist()
  })
})
function persist() {
  let data = JSON.stringify(sim.save([]))
  fs.writeFileSync(saveFile + '.tmp', data)
  fs.renameSync(saveFile + '.tmp', saveFile)
}
setInterval(() => {
  if (!peers.size) return
  let players = [...peers.values()]
  sim.update(0.05, players)
  if (++frames % 2) return
  let packet = JSON.stringify({
    players,
    s: sim.s,
    delta: sim.delta.splice(0),
    events: sim.events.splice(0),
  })
  for (let ws of peers.keys()) send(ws, packet)
  if (frames % 300 === 0) persist()
}, 50)
for (let signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    for (let p of peers.values()) if (load(p)) sim.ship(p, true)
    persist()
    process.exit(0)
  })
server.listen(port, '0.0.0.0', () => {
  console.log('Dustshift • Open http://localhost:' + port + ' and choose Co-op')
  let interfaces = {}
  try {
    interfaces = os.networkInterfaces()
  } catch {
    console.log('Automatic LAN address lookup unavailable. Use your local IP address and port ' + port)
  }
  for (let ni of Object.values(interfaces).flat())
    if (ni.family === 'IPv4' && !ni.internal)
      console.log('On your trusted network • http://' + ni.address + ':' + port)
})
