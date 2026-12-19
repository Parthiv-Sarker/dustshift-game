import { view } from './view.js'
import { icon, setIcons } from './icons.js'
import { audioStart, chime, mix } from './sound.js'
import {
  hexLayout,
  create,
  pilot,
  plans,
  tools,
  tech,
  orders,
  price,
  block,
  load,
  capacity,
  toolIndex,
  power,
  pads,
  nearest,
  dist,
  count,
  target,
  placeOK,
  ground,
  clamp,
  minerals,
  ore,
  cell,
  toPos,
  sector,
  field,
  N,
  H,
  CELLS,
  FULL,
  KG,
} from './sim.js'
const $ = (id) => document.getElementById(id)
const set = (id, text) => {
  if ($(id).textContent !== text) $(id).textContent = text
}
const html = (id, text) => {
  if ($(id).memo !== text) {
    $(id).memo = text
    $(id).innerHTML = text
  }
}
const bar = (id, val) => ($(id).style.width = clamp(val * 100, 0, 100) + '%')
const fx = (x, n = 1) => x.toFixed(n),
  num = (x) => x.toLocaleString('en-US')
const canvas = $('world'),
  keys = {},
  touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
const storage = 'dustshift-v1-',
  saved = (k) => {
    try {
      return JSON.parse(localStorage.getItem(storage + k))
    } catch {
      return null
    }
  }
let noSave = false
function store(k, v) {
  try {
    localStorage.setItem(storage + k, JSON.stringify(v))
    return true
  } catch {
    noSave = true
    return false
  }
}
let settings = {
  sound: true,
  cycle: true,
  torch: false,
  volume: 0.56,
  quality: touch ? 0 : 1,
  sense: 1,
  still: false,
  ...saved('prefs'),
}
let sim = create(),
  s = sim.s,
  p = null,
  mode = 'menu',
  panel = '',
  tab = 'gear',
  build = '',
  waypoint = null,
  scan = 0,
  dirty = true
let conn = null,
  players = [],
  netTime = 0,
  lastSave = 0,
  game,
  mouse = false,
  button = false,
  stickX = 0,
  stickZ = 0,
  hop = 0,
  vy = 0,
  speed = 0,
  walkX = 0,
  walkZ = 0,
  acc = 0,
  lookId = null,
  stickId = null,
  lookX,
  lookY,
  stall = 0,
  prevLoad = 0
let winShown = false,
  needsFrame = true
setIcons()
if (touch) document.body.classList.add('touch')
function refreshTitle() {
  $('launch').querySelector('b').textContent = saved('solo') ? 'Resume expedition' : 'Start expedition'
  $('sound').innerHTML = icon(settings.sound ? 'sound' : 'mute')
}
function prefs() {
  store('prefs', settings)
  refreshTitle()
  game?.resize(settings.quality)
  needsFrame = true
}
refreshTitle()
try {
  game = view(canvas)
  game.resize(settings.quality)
} catch (e) {
  $('fatal').hidden = false
  throw e
}
function labelKey(k) {
  return '<kbd>' + k + '</kbd>'
}
function notice(txt, cls = '') {
  let a = document.createElement('span')
  a.textContent = txt
  a.className = cls
  $('alerts').append(a)
  if ($('alerts').childElementCount > 3) $('alerts').firstElementChild.remove()
  setTimeout(() => a.remove(), 2800)
}
function save() {
  if (!p || mode === 'crew') return
  if (!store(mode, sim.save([{ ...p, down: false }])) && !noSaveWarned) {
    notice('Storage unavailable · Session only', 'warn')
    noSaveWarned = true
  }
}
let noSaveWarned = false
window.addEventListener('pagehide', save)
function unlock() {
  hadLock = false
  ignoreRelease = performance.now() + 850
  if (document.pointerLockElement) document.exitPointerLock?.()
}
function lock() {
  if (touch || !canvas.requestPointerLock || panel || !p || document.pointerLockElement) return
  try {
    canvas.requestPointerLock()?.catch(() => {})
  } catch {}
}
function resetControls() {
  mouse = button = false
  stickX = stickZ = speed = walkX = walkZ = 0
  lookId = stickId = null
  for (let k in keys) delete keys[k]
  if (p) p.down = false
  $('stick').firstElementChild.style.transform = ''
}
function enter(next, data, id) {
  audioStart()
  mode = next
  sim = create(next === 'creative')
  s = sim.s
  if (data) {
    try {
      sim.restore(data)
    } catch {
      data = null
    }
  }
  p = data?.players.find((q) => q.id === (id || 0)) || pilot(id)
  players = data?.players || []
  build = ''
  waypoint = null
  scan = hop = vy = acc = stall = prevLoad = 0
  dirty = true
  winShown = s.completed
  game.reset()
  $('alerts').replaceChildren()
  document.body.classList.add('playing')
  $('menu').hidden = true
  $('hud').hidden = false
  resume()
  if (mode !== 'crew') save()
}
function start(which, fresh = false) {
  enter(which, fresh ? null : saved(which))
}
function main() {
  save()
  resetControls()
  p = null
  mode = 'menu'
  if (conn) {
    let c = conn
    conn = null
    c.close()
  }
  unlock()
  panel = ''
  $('modal').hidden = true
  $('menu').hidden = false
  $('hud').hidden = true
  document.body.classList.remove('playing')
  sim = create()
  s = sim.s
  dirty = true
  refreshTitle()
  game.reset()
  needsFrame = true
}
function resume() {
  panel = ''
  $('modal').hidden = true
  document.activeElement?.blur()
  resetControls()
  needsFrame = true
  lock()
}
function closePanel() {
  if (!p) {
    if (conn) {
      let c = conn
      conn = null
      c.close()
    }
    resume()
    return
  }
  if (['settings', 'help', 'reset'].includes(panel)) {
    openPanel('pause')
    return
  }
  resume()
}
function action(m) {
  if (!p) return
  if (mode === 'crew') {
    if (conn?.readyState === 1) {
      sendPose()
      conn.send(JSON.stringify(m))
    }
    return
  }
  sim.action(p, m)
  processEvents()
  save()
}
function sendPose() {
  if (p && conn?.readyState === 1)
    conn.send(JSON.stringify({ type: 'pose', x: p.x, z: p.z, a: p.a, pitch: p.pitch, down: p.down }))
}
function processEvents() {
  for (let e of sim.events.splice(0)) {
    if (e.id !== -1 && e.id !== p.id) continue
    if (e.fx === 'warp') {
      Object.assign(p, e.at, { a: 0, pitch: -0.36 })
      walkX = walkZ = 0
      waypoint = null
    }
    if (e.fx === 'ship' || e.fx === 'coin') game.launch(e.at)
    notice(e.msg, e.fx === 'warn' ? 'warn' : '')
    chime(e.fx)
  }
  if (s.completed && !winShown) {
    winShown = true
    openPanel('win')
    save()
  }
}
function join() {
  if (!['http:', 'https:'].includes(location.protocol)) {
    openPanel('crew')
    return
  }
  openPanel('connecting')
  let ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/crew')
  conn = ws
  let wait = setTimeout(() => {
    if (conn === ws && !p) ws.close()
  }, 6500)
  ws.onmessage = (e) => {
    if (conn !== ws) return
    let m = JSON.parse(e.data)
    if (m.init) {
      clearTimeout(wait)
      enter('crew', m.init, m.id)
      notice('Crew connected · Pilot ' + m.id)
      return
    }
    if (!p) return
    Object.assign(s, m.s)
    players = m.players
    let self = players.find((a) => a.id === p.id)
    if (self) {
      p.bag = self.bag
      p.car = self.car
      p.equip = self.equip
    }
    for (let i of m.delta) sim.hex.mark(i)
    if (m.delta.length) dirty = true
    sim.events.push(...m.events)
    processEvents()
    if (panel === 'map' && performance.now() - mapRefresh > 300) drawMap()
    if (['shop', 'build'].includes(panel) && $('balance')) set('balance', balance())
  }
  ws.onclose = (e) => {
    clearTimeout(wait)
    if (conn !== ws) return
    conn = null
    main()
    openPanel(
      'offline',
      e.code === 4001
        ? 'The crew is full. Up to 16 pilots can connect.'
        : 'No crew server responded. Start the included LAN host and join through its local address.',
    )
  }
}
const keyButton = (id, title, style = 'ghost', ic = '') =>
  '<button class="' + style + ' wide" id="' + id + '">' + (ic ? icon(ic) : '') + title + '</button>'
const descriptions = (a, b, right = '') =>
  '<div class="rowend"><div><h3>' + a + '</h3><p>' + b + '</p></div>' + right + '</div>'
const balance = () =>
  num(s.cash) +
  ' CR   ·   ' +
  (s.creative ? 'Free build' : power(s) + ' MW free') +
  '   ·   ' +
  (s.samples[3] / KG).toFixed(1) +
  ' kg ice'
const header = (title, sub) =>
  '<div class="head"><div><div class="kicker">' +
  sub +
  '</div><h2>' +
  title +
  '</h2></div><button class="sq" aria-label="Close" id="close">' +
  icon('close') +
  '</button></div>'
const card = (title, meta, desc, act, txt, disabled = false) =>
  '<div class="card"><h3>' +
  title +
  '<small>' +
  meta +
  '</small></h3><p>' +
  desc +
  '</p><button class="solid" data-act="' +
  act +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  txt +
  '</button></div>'
function shopPage(isBuild) {
  let body =
    header(isBuild ? 'Construction' : 'Workshop', isBuild ? 'SITE ENGINEERING' : 'ARES SUPPLY') +
    '<div class="bar" id="balance">' +
    balance() +
    '</div>'
  if (!isBuild)
    body +=
      '<div class="tabs">' +
      [
        ['gear', 'Tools'],
        ['suit', 'Suit & research'],
        ['ride', 'Vehicles'],
      ]
        .map(
          ([i, t]) =>
            '<button data-act="tab-' +
            i +
            '" class="chooser ' +
            (tab === i ? 'active' : '') +
            '">' +
            t +
            '</button>',
        )
        .join('') +
      '</div>'
  else
    body +=
      '<p>Select a unit, aim at open ground and click to deploy. Orange pads mark blocked sites.</p>'
  body += '<div class="tools">'
  function purchase(k, name, meta, desc) {
    let reason = block(s, k),
      cost = price(s, k),
      title = reason || (isBuild ? 'Place' : 'Research') + (cost ? ' · ' + num(cost) + ' CR' : '')
    if (reason === 'Max level') title = 'Fully researched'
    body += card(name, meta, desc, 'buy-' + k, title, !!reason || s.cash < cost)
  }
  if (isBuild) {
    if (count(s, 'forge')) {
      body +=
        '<div class="card"><h3>Freight routing<small>' +
        s.queue.length +
        ' queued</small></h3><p>Change the processing route for all future shipments. Material in transit keeps its original route.</p><div class="tabs">' +
        [
          ['raw', 'Raw · instant'],
          ['kiln', 'Kiln · +50%'],
          ['glass', 'Glass · +100%'],
        ]
          .filter(([k]) => k !== 'glass' || count(s, 'press'))
          .map(
            ([k, label]) =>
              '<button class="chooser ' +
              (s.route === k ? 'active' : '') +
              '" data-act="route-' +
              k +
              '">' +
              label +
              '</button>',
          )
          .join('') +
        '</div></div>'
    }
    for (let [k, [name, c, w, max, desc]] of Object.entries(plans))
      purchase(k, name, count(s, k) + ' / ' + max, desc + (w > 0 ? ' Uses ' + w + ' MW.' : ''))
  } else if (tab === 'gear') {
    tools.forEach(([name, c, r, rate, tank, desc], i) => {
      let owned = i <= s.kit,
        active = i === toolIndex(s, p),
        next = i === s.kit + 1
      body += card(
        name,
        fx(r * 2) + ' m',
        desc + '. ' + rate / KG + ' kg/s · ' + tank + ' kg base tank.',
        owned ? 'equip-' + i : 'buy-tool',
        active
          ? 'Equipped'
          : owned
            ? 'Equip'
            : next
              ? 'Unlock · ' + num(c) + ' CR'
              : 'Unlock previous tool',
        active || (!owned && (!next || s.cash < c)),
      )
    })
  } else {
    if (tab === 'ride' && s.levels.rover)
      body += card(
        s.levels.crawler ? 'Atlas crawler' : 'Nomad rover',
        'V',
        'Driver controls use the same movement and sweep keys.',
        'drive',
        p.car ? 'Exit vehicle' : 'Drive now',
      )
    for (let [k, [name, c, max, desc]] of Object.entries(tech)) {
      if (['rover', 'crawler'].includes(k) !== (tab === 'ride')) continue
      purchase(k, name, 'LV ' + s.levels[k] + ' / ' + max, desc)
    }
  }
  return body + '</div>'
}

let mapMode = 'near',
  mapTile = 0,
  mapRefresh = 0
function mapPage() {
  const aimed = target(s, p)
  mapTile = hexLayout.at(aimed.x, aimed.z)
  let body =
    header('Survey map', 'Jezero crater · ' + fx((s.cleared / CELLS) * 100, 2) + '% restored') +
    '<div class="mapwrap"><div><div class="tabs mapModes">' +
    [
      ['near', 'Nearby'],
      ['all', 'All hexes'],
      ['sectors', 'Sectors'],
    ]
      .map(([id, text]) => '<button class="chooser" data-act="layer-' + id + '">' + text + '</button>')
      .join('') +
    '</div><canvas id="atlas" width="840" height="840" aria-label="Cleanup map"></canvas><div id="inspectTile" class="bar"></div></div>' +
    '<div class="mapInfo"><div class="kicker">Hex cleanup</div><h3 id="mapTotal"></h3>' +
    '<div class="tileKey"><span>Untouched</span><span>In progress</span><span>Clean</span></div>' +
    '<p>Blue ground marks ice. Tap the map to set a waypoint or choose a station to travel.</p><div class="kicker">Fast travel</div>'
  pads(s).forEach(
    (b, i) =>
      (body +=
        '<button class="ghost wide" data-act="pad-' +
        i +
        '">' +
        icon('pin') +
        (i ? 'Station ' + i : 'Base camp') +
        ' · ' +
        Math.round(dist(p, b)) +
        ' m</button>'),
  )
  if (waypoint) body += keyButton('clearWP', 'Clear waypoint')
  return body + '</div></div><p>Survey totals</p><div class="bar" id="surveyTotals"></div>'
}
function inspectTile() {
  const h = hexLayout.byId[mapTile]
  if (!h) return
  const n = sim.hex.counts[mapTile]
  set(
    'inspectTile',
    'Hex ' +
      h.number +
      '  ·  ' +
      sim.hex.percent[mapTile] +
      '% clean  ·  ' +
      (h.total === n ? 'Complete' : h.total - n + (h.total - n === 1 ? ' patch left' : ' patches left')),
  )
}
function drawMap() {
  const c = $('atlas'),
    ctx = c.getContext('2d'),
    size = c.width,
    near = mapMode === 'near'
  const span = near ? 24 : 96,
    scale = size / span
  const left = clamp(p.x - span / 2, -H, H - span),
    top = clamp(p.z - span / 2, -H, H - span)
  const X = (x) => (x - left) * scale,
    Z = (z) => (z - top) * scale
  mapRefresh = performance.now()
  for (const b of document.querySelectorAll('.mapModes button')) {
    const on = b.dataset.act === 'layer-' + mapMode
    b.classList.toggle('active', on)
    b.setAttribute('aria-pressed', on)
  }
  set('mapTotal', sim.hex.complete + ' of ' + hexLayout.tiles.length + ' complete')
  set('surveyTotals', minerals.map((m, i) => m + ' ' + fx(s.samples[i] / KG) + ' kg').join('   ·   '))
  inspectTile()
  const source = document.createElement('canvas')
  source.width = source.height = N
  const a = source.getContext('2d'),
    px = a.createImageData(N, N)
  const pal = [
    [150, 73, 50, 255],
    [172, 83, 54, 255],
    [199, 111, 77, 255],
    [57, 130, 156, 255],
    [45, 48, 57, 255],
  ]
  for (let i = 0; i < CELLS; i++) px.data.set(pal[sim.grid[i] ? 4 : ore[i]], 4 * i)
  a.putImageData(px, 0, 0)
  ctx.drawImage(source, (left + H) * 4, (top + H) * 4, span * 4, span * 4, 0, 0, size, size)
  if (mapMode === 'sectors') {
    ctx.strokeStyle = '#ffe5c39f'
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 23px sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.lineWidth = 2
    for (let i = 0; i < 16; i++) {
      const x = ((i % 4) * size) / 4,
        y = ((i >> 2) * size) / 4
      ctx.strokeRect(x, y, size / 4, size / 4)
      ctx.fillText(field(i) + '  ' + Math.floor((s.byZone[i] / FULL) * 100) + '%', x + 10, y + 30)
    }
  } else {
    const r = hexLayout.radius * scale
    ctx.lineJoin = 'round'
    ctx.font = '700 27px Arial,sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const h of hexLayout.tiles) {
      const x = X(h.x),
        z = Z(h.z),
        value = sim.hex.percent[h.id]
      if (x < -r || x > size + r || z < -r || z > size + r) continue
      const color = value === 100 ? '#87ffdd' : value ? '#ffbc57' : '#ffe7c3'
      ctx.beginPath()
      for (let i = 0; i < 6; i++) {
        let rad = (i * Math.PI) / 3
        ctx.lineTo(x + Math.sin(rad) * r, z + Math.cos(rad) * r)
      }
      ctx.closePath()
      if (value) {
        ctx.fillStyle = value === 100 ? '#0ea37fa8' : 'rgba(255,157,25,' + (0.15 + value * 0.0029) + ')'
        ctx.fill()
      }
      ctx.strokeStyle = color + (value ? 'fc' : '85')
      ctx.lineWidth = near ? 2 : 1.25
      ctx.stroke()
      if (near) {
        const tx = X(h.labelX),
          tz = Z(h.labelZ)
        const nearDot = [p, ...s.sites, ...s.drones, ...players].some(
          (b) => Math.hypot(tx - X(b.x), tz - Z(b.z)) < 45,
        )
        const offset = nearDot ? (tz < Z(p.z) ? -33 : 33) : 0
        if (tx < 40 || tx > size - 40 || tz + offset < 20 || tz + offset > size - 20) continue
        ctx.lineWidth = 7
        ctx.strokeStyle = '#22191edd'
        ctx.fillStyle = color
        ctx.strokeText(value + '%', tx, tz + offset)
        ctx.fillText(value + '%', tx, tz + offset)
      }
    }
  }
  function dot(q, color, rr) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(X(q.x), Z(q.z), rr, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#19171d'
    ctx.lineWidth = 2
    ctx.stroke()
  }
  for (const b of s.sites) dot(b, ['depot', 'hub'].includes(b.type) ? '#8fffe1' : '#ffc94c', 9)
  for (const b of s.drones) dot(b, '#e1fa6a', 6)
  if (waypoint) dot(waypoint, '#fa602c', 13)
  for (const q of players) if (q.id !== p.id) dot(q, '#67bfff', 10)
  dot(p, '#fff', 11)
  ctx.beginPath()
  ctx.moveTo(X(p.x), Z(p.z))
  ctx.lineTo(X(p.x) - 24 * Math.sin(p.a), Z(p.z) - 24 * Math.cos(p.a))
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 4
  ctx.stroke()
  function coords(e) {
    const b = c.getBoundingClientRect()
    return {
      x: left + (span * (e.clientX - b.left)) / b.width,
      z: top + (span * (e.clientY - b.top)) / b.height,
    }
  }
  c.onpointermove = c.onpointerdown = (e) => {
    const pt = coords(e)
    mapTile = hexLayout.at(pt.x, pt.z)
    inspectTile()
  }
  c.onclick = (e) => {
    waypoint = coords(e)
    resume()
    notice('Waypoint added')
  }
}
function openPanel(name, detail = '') {
  if (!panel) {
    resetControls()
    sendPose()
    save()
  }
  panel = name
  unlock()
  $('modal').hidden = false
  let body = '',
    compact = true,
    old = $('panel').scrollTop
  const btn = keyButton,
    info = descriptions
  if (name === 'pause') {
    body =
      header(
        mode === 'crew' ? 'Crew menu' : 'Paused',
        mode === 'crew'
          ? players.length + ' / 16 pilots · World stays live'
          : noSave
            ? 'Session only'
            : mode === 'creative'
              ? 'Creative save'
              : 'Expedition saved',
      ) +
      btn('return', 'Resume', 'solid', 'play') +
      btn('mapBtn', 'Survey map', 'ghost', 'map') +
      btn('guide', 'Field manual', 'ghost', 'book') +
      btn('tune', 'Settings', 'ghost', 'settings') +
      btn('exit', 'Main menu', 'ghost', 'home')
    if (mode !== 'crew')
      body += btn('fresh', 'Restart ' + (s.creative ? 'creative mode' : 'expedition'), 'ghost danger')
  } else if (name === 'reset') {
    body =
      header('Restart this save?', 'Confirm reset') +
      '<p>This replaces only the current ' +
      (s.creative ? 'creative' : 'expedition') +
      ' save and its cleared terrain.</p>' +
      btn('discard', 'Restart', 'solid') +
      btn('cancel', 'Keep playing')
  } else if (name === 'settings') {
    body =
      header('Settings', 'Suit preferences') +
      info(
        'Sound',
        'Effects and Martian wind.',
        '<button class="ghost" id="sound2">' + (settings.sound ? 'On' : 'Off') + '</button>',
      ) +
      info(
        'Volume',
        '',
        '<input id="volume" aria-label="Volume" type="range" min="0" max="1" step=".01" value="' +
          settings.volume +
          '">',
      ) +
      info(
        'Graphics',
        'Low disables shadows.',
        '<select id="quality" aria-label="Graphics">' +
          ['Low', 'Balanced', 'High']
            .map(
              (x, i) =>
                '<option value="' +
                i +
                '" ' +
                (i === settings.quality ? 'selected' : '') +
                '>' +
                x +
                '</option>',
            )
            .join('') +
          '</select>',
      ) +
      info(
        'Look speed',
        '',
        '<input aria-label="Look speed" id="sense" type="range" min=".3" max="2.4" step=".1" value="' +
          settings.sense +
          '">',
      ) +
      info(
        'Day and night',
        'Turn off for permanent daylight.',
        '<button class="ghost" id="cycle">' + (settings.cycle ? 'On' : 'Off') + '</button>',
      ) +
      info(
        'Helmet light',
        'L toggles extra light.',
        '<button class="ghost" id="torch">' + (settings.torch ? 'On' : 'Auto') + '</button>',
      ) +
      info(
        'Reduced motion',
        'Limit bobbing and particles.',
        '<button class="ghost" id="still">' + (settings.still ? 'On' : 'Off') + '</button>',
      ) +
      btn('done', 'Done', 'solid')
  } else if (name === 'help') {
    compact = false
    body =
      header('Field manual', 'Mars reclamation') +
      '<div class="bar">Restore 80% of the crater and build three biospheres. Complete all 16 sectors for full clearance.</div>' +
      info(
        '01    Sweep a path',
        'Move with WASD or the left stick. Look with the mouse, drag the screen or use the arrow keys. Hold left click, F or the wind button while moving the ring across red soil. The map badge shows the hex under your brush. Amber percentages mark work in progress. A mint check marks a fully clean hex. Each patch pays once. L boosts your light at night. Hold Shift to sprint. Space jumps in low gravity.',
      ) +
      info(
        '02    Ship your haul',
        'Approach the mint station marker and press E or the credit button. Selling 5 kg earns your first contract bonus. Use M or the hex badge to fast travel and set waypoints. Scanning with R reveals nearby ice.',
      ) +
      info(
        '03    Scale up',
        'U opens the workshop. Unlock wider tools, larger tanks and vehicles. Press V to enter or leave a rover. Drive with W and S, steer with A and D or turn the camera. Hold sweep to operate the brushes.',
      ) +
      info(
        '04    Automate',
        'B opens construction. Click or use the sweep button to confirm placement. Right-click or open Build again to cancel. Solar arrays expand grid capacity. Skimmers hunt remaining dust. Kilns and glass works automatically connect to base by belt and add value to shipments. Choose a route in Build after installing a kiln.',
      ) +
      info(
        '05    Bring back life',
        'Every 12 kg of water ice surveyed unlocks another biosphere project. Find blue deposits on the map. Reclaim all the ground and keep your outpost running after the main goal.',
      ) +
      info(
        'Save and pause',
        'Press Esc or P to pause. Solo expedition and creative mode save separately in this browser. For co-op the host saves the world. Creative mode unlocks equipment and removes building costs.',
      ) +
      btn('done', 'Got it', 'solid')
  } else if (name === 'shop' || name === 'build') {
    body = shopPage(name === 'build')
    compact = false
  } else if (name === 'map') {
    body = mapPage()
    compact = false
  } else if (name === 'crew' || name === 'offline' || name === 'connecting') {
    body = header('Co-op', 'LAN expedition · 16 pilots')
    if (name === 'connecting') body += '<p>Joining the shared crater…</p>'
    else
      body +=
        '<p>' +
        (detail ||
          'Work together on the same terrain. Credits, technology, structures and restoration progress are shared.') +
        '</p>' +
        (location.protocol !== 'file:' ? btn('connect', 'Join this host', 'solid') : '') +
        '<div class="rowend"><div><h3>Host on your network</h3><p>Extract the project ZIP. In its folder, run <code>node crew.cjs</code> using Node 20 or newer. No installation of packages is needed.</p><p>Open the address printed by the host, choose Co-op and join. Friends on the same trusted Wi-Fi can use the LAN address. The standalone file runs solo.</p></div></div>'
    body += btn('done', 'Back')
  } else if (name === 'win') {
    body =
      header('First bloom', 'Mission complete') +
      '<p>All three habitats are alive. Your crew restored ' +
      fx((s.cleared / CELLS) * 100) +
      '% of Jezero and shipped ' +
      fx(s.shipped / KG) +
      ' kg of material. Keep sweeping to reach 100%.</p>' +
      btn('done', 'Keep exploring', 'solid')
  }
  $('panel').className = compact ? 'compact' : ''
  $('panel').innerHTML = body
  $('panel').scrollTop = detail === 'retain' ? old : 0
  if (name === 'map') drawMap()
  if (name === 'settings')
    for (let k of ['volume', 'sense', 'quality'])
      $(k).oninput = (e) => {
        settings[k] = Number(e.target.value)
        if (k === 'volume') settings.sound = true
        prefs()
      }
}
$('panel').onclick = (e) => {
  let b = e.target.closest('button')
  if (!b || b.disabled) return
  chime('tap')
  if (b.dataset.act) {
    let [type, k] = b.dataset.act.split('-')
    if (type === 'layer') {
      mapMode = k
      drawMap()
      return
    }
    if (type === 'route') {
      action({ type, k })
      if (mode === 'crew')
        setTimeout(() => {
          if (panel === 'build') openPanel('build', 'retain')
        }, 265)
      else openPanel('build', 'retain')
      return
    }
    if (type === 'pad') {
      resume()
      action({ type: 'jumpTo', index: +k })
      return
    }
    if (type === 'tab') {
      tab = k
      openPanel('shop')
      return
    }
    if (type === 'drive') {
      resume()
      action({ type: 'car' })
      return
    }
    if (type === 'buy' && panel === 'build') {
      build = k
      resume()
      return
    }
    action({ type, k, index: +k })
    if (mode === 'crew')
      setTimeout(() => {
        if (panel === 'shop') openPanel('shop', 'retain')
      }, 240)
    else openPanel('shop', 'retain')
    return
  }
  switch (b.id) {
    case 'close':
    case 'done':
      closePanel()
      break
    case 'return':
    case 'cancel':
      resume()
      break
    case 'guide':
      openPanel('help')
      break
    case 'tune':
      openPanel('settings')
      break
    case 'exit':
      main()
      break
    case 'fresh':
      openPanel('reset')
      break
    case 'discard':
      start(mode, true)
      break
    case 'sound2':
    case 'cycle':
    case 'torch':
    case 'still': {
      let k = b.id === 'sound2' ? 'sound' : 'still'
      settings[k] = !settings[k]
      prefs()
      openPanel('settings', 'retain')
      break
    }
    case 'mapBtn':
      openPanel('map')
      break
    case 'connect':
      join()
      break
    case 'clearWP':
      waypoint = null
      resume()
      break
  }
}
$('modal').onclick = (e) => {
  if (e.target === $('modal')) closePanel()
}
$('launch').onclick = () => start('solo')
$('creative').onclick = () => start('creative')
$('help').onclick = () => openPanel('help')
$('crew').onclick = () => openPanel('crew')
$('options').onclick = () => openPanel('settings')
$('sound').onclick = () => {
  settings.sound = !settings.sound
  prefs()
}
$('screen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    $('screen').hidden = true
  }
}
document.addEventListener(
  'click',
  (e) => {
    if (e.target.closest('button')) {
      audioStart()
      if (settings.sound) {
        mix(settings.volume, false, false, !!p)
        chime('tap')
      }
    }
  },
  true,
)
function locationAhead() {
  const range = clamp(1.5 / Math.tan(Math.max(0.13, -p.pitch)), 3.7, 8)
  return { x: p.x - Math.sin(p.a) * range, z: p.z - Math.cos(p.a) * range }
}
function doSweep() {
  if (build) {
    const loc = locationAhead()
    if (!placeOK(s, loc.x, loc.z)) {
      notice('Select open ground inside the boundary', 'warn')
      return
    }
    action({ type: 'buy', k: build, ...loc })
    build = ''
    return
  }
  mouse = true
}
function jump() {
  if (p && !p.car && hop <= 0) {
    vy = 3.45
    hop = 0.01
  }
}
function toggleBuild() {
  if (build) {
    build = ''
    notice('Build cancelled')
  } else openPanel('build')
}
function radar() {
  scan = 5
  chime('scan')
  notice('Survey pulse · Blue marks water ice')
}
$('pause').onclick = () => openPanel('pause')
$('showmap').onclick = () => openPanel('map')
$('shop').onclick = () => {
  tab = 'gear'
  openPanel('shop')
}
$('build').onclick = toggleBuild
$('ping').onclick = radar
$('use').onclick = () => action({ type: 'sell' })
$('vehicle').onclick = () => action({ type: 'car' })
$('leap').onclick = jump
$('sweep').onpointerdown = (e) => {
  e.currentTarget.setPointerCapture(e.pointerId)
  if (build) doSweep()
  else button = true
}
$('sweep').onpointerup = $('sweep').onpointercancel = () => (button = false)
canvas.oncontextmenu = (e) => {
  e.preventDefault()
  if (build) toggleBuild()
}
canvas.onpointerdown = (e) => {
  if (!p || panel || e.button !== 0) return
  audioStart()
  if (e.pointerType !== 'touch') {
    lock()
    doSweep()
  } else if (!document.body.classList.contains('touch')) document.body.classList.add('touch')
  lookId = e.pointerId
  lookX = e.clientX
  lookY = e.clientY
}
const look = (dx, dy) => {
  p.a -= dx * 0.0028 * settings.sense
  p.pitch = clamp(p.pitch - dy * 0.00263 * settings.sense, -1.48, 1.23)
}
document.addEventListener('mousemove', (e) => {
  if (p && !panel && document.pointerLockElement === canvas) look(e.movementX, e.movementY)
})
window.addEventListener('pointermove', (e) => {
  if (!p || panel) return
  if (e.pointerId === lookId && !document.pointerLockElement) {
    let mul = e.pointerType === 'touch' ? 2 : 1
    look((e.clientX - lookX) * mul, (e.clientY - lookY) * mul)
    lookX = e.clientX
    lookY = e.clientY
  }
  if (e.pointerId === stickId) steer(e)
})
function steer(e) {
  let r = $('stick').getBoundingClientRect(),
    x = e.clientX - r.left - r.width / 2,
    z = e.clientY - r.top - r.height / 2
  let d = Math.max(r.width * 0.32, Math.hypot(x, z))
  stickX = x / d
  stickZ = -z / d
  $('stick').firstElementChild.style.transform = 'translate(' + stickX * 28 + 'px,' + -stickZ * 28 + 'px)'
}
$('stick').onpointerdown = (e) => {
  stickId = e.pointerId
  e.currentTarget.setPointerCapture(e.pointerId)
  steer(e)
}
function release(e) {
  if (e.pointerType !== 'touch') mouse = false
  if (lookId === e.pointerId) lookId = null
  if (stickId === e.pointerId) {
    stickId = null
    stickX = stickZ = 0
    $('stick').firstElementChild.style.transform = ''
  }
}
window.addEventListener('pointerup', release)
window.addEventListener('pointercancel', release)
let hadLock = false,
  ignoreRelease = 0
document.onpointerlockchange = () => {
  const active = document.pointerLockElement === canvas
  if (hadLock && !active && p && !panel && performance.now() > ignoreRelease) openPanel('pause')
  hadLock = active
}
window.onblur = () => {
  resetControls()
  if (p && !panel && mode !== 'crew') openPanel('pause')
  sendPose()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    resetControls()
    save()
    sendPose()
  } else needsFrame = true
})
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  let k = e.code
  if (e.repeat) return
  if (panel) {
    if (
      k === 'Escape' ||
      (p && { shop: 'KeyU', map: 'KeyM', build: 'KeyB', pause: 'KeyP' }[panel] === k)
    ) {
      e.preventDefault()
      closePanel()
    }
    return
  }
  if (!p) return
  keys[k] = true
  if (k === 'Space' || k.startsWith('Arrow')) e.preventDefault()
  switch (k) {
    case 'Escape':
    case 'KeyP':
      openPanel('pause')
      break
    case 'Space':
      jump()
      break
    case 'KeyE':
      action({ type: 'sell' })
      break
    case 'KeyU':
      tab = 'gear'
      openPanel('shop')
      break
    case 'KeyM':
      openPanel('map')
      break
    case 'KeyB':
      toggleBuild()
      break
    case 'KeyR':
      radar()
      break
    case 'KeyL':
      settings.torch = !settings.torch
      store('prefs', settings)
      notice(settings.torch ? 'Light on' : 'Automatic lighting')
      break
    case 'KeyV':
      action({ type: 'car' })
      break
    case 'KeyF':
      if (build) {
        doSweep()
        keys[k] = false
      }
      break
    case 'KeyH':
      openPanel('help')
      break
  }
  if (k.startsWith('Digit') && +k[5] <= s.kit + 1) action({ type: 'equip', index: +k[5] - 1 })
})
window.addEventListener('keyup', (e) => (keys[e.code] = false))
function move(dt) {
  const held = (k) => (keys[k] ? 1 : 0)
  p.a += (held('ArrowLeft') - held('ArrowRight')) * dt * 1.75
  p.pitch = clamp(p.pitch + (held('ArrowUp') - held('ArrowDown')) * dt * 1.28, -1.48, 1.23)
  let f = held('KeyW') - held('KeyS') + stickZ,
    x = held('KeyD') - held('KeyA') + stickX
  if (p.car) {
    p.a -= dt * x * 1.72
    x = 0
  }
  let max =
    (p.car ? 10.4 : (keys.ShiftLeft || keys.ShiftRight ? 6.5 : 3.96) * (1 + 0.25 * s.levels.drive)) /
    Math.max(1, Math.hypot(f, x))
  let sn = Math.sin(p.a),
    cs = Math.cos(p.a),
    r = 1 - Math.exp(-dt * (p.car ? 4 : 14))
  walkX += ((cs * x - sn * f) * max - walkX) * r
  walkZ += ((-cs * f - sn * x) * max - walkZ) * r
  speed = p.car ? -walkX * sn - walkZ * cs : Math.hypot(walkX, walkZ)
  if (hop > 0) {
    vy -= dt * 4.78
    hop = Math.max(0, hop + vy * dt)
  }
  p.x += walkX * dt
  p.z += walkZ * dt
  let blocks = [...s.sites, { type: 'house', x: -10, z: -1 }]
  for (let b of blocks) {
    let limit =
      (b.type === 'house' ? 3.65 : b.type === 'hub' ? 2.04 : b.type === 'drone' ? 0.68 : 1.21) +
      (p.car ? 1.48 : 0.24)
    let d = dist(p, b)
    if (d < limit && hop < 1) {
      p.x = b.x + (d ? (p.x - b.x) / d : 0) * limit
      p.z = b.z + (d ? (p.z - b.z) / d : 1) * limit
    }
  }
  p.x = clamp(p.x, -47.98, 47.98)
  p.z = clamp(p.z, -47.98, 47.98)
  p.down = !!(mouse || button || keys.KeyF) && !build
  if (waypoint && dist(p, waypoint) < 1.6) {
    waypoint = null
    notice('Waypoint reached')
  }
  scan = Math.max(0, scan - dt)
}
function hud() {
  let n = load(p),
    cap = capacity(s, p),
    z = sector(cell(p.x, p.z)),
    hub = nearest(s, p),
    d = dist(p, hub),
    ready = d <= 5.2 || s.levels.link,
    full = n >= cap
  const point = target(s, p),
    tileID = hexLayout.at(point.x, point.z),
    tilePct = sim.hex.percent[tileID]
  set('sector', 'Hex ' + tilePct + '%')
  $('sector').style.color = tilePct === 100 ? 'var(--mint)' : tilePct ? '#ffc067' : 'inherit'
  $('showmap').title =
    'Hex ' +
    hexLayout.byId[tileID].number +
    ' · ' +
    tilePct +
    '% clean · Sector ' +
    field(z) +
    ' · ' +
    Math.floor((s.byZone[z] * 100) / FULL) +
    '% clean · Map (M)'
  set('credits', s.creative ? 'CREATIVE' : num(s.cash) + ' CR')
  set('tool', p.car === 2 ? 'Atlas crawler' : p.car ? 'Nomad rover' : tools[toolIndex(s, p)][0])
  set('mass', fx(n / KG, 2) + ' / ' + cap / KG + ' kg')
  const a = point
  set(
    'extra',
    (scan ? 'Scan · ' + minerals[ore[cell(a.x, a.z)]] : fx((s.cleared / CELLS) * 100, 2) + '% restored') +
      '  /  ' +
      (mode === 'crew'
        ? players.length + ' pilots'
        : s.queue.length
          ? s.queue.length + ' refining'
          : s.drones.length + (s.drones.length === 1 ? ' skimmer' : ' skimmers')),
  )
  bar('tank', n / cap)
  $('tank').style.background = full ? '#ff8f4f' : 'var(--mint)'
  let heading = ((Math.round((-p.a * 180) / Math.PI) % 360) + 360) % 360
  set(
    'heading',
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(heading / 45) % 8] +
      '  ·  ' +
      String(heading).padStart(3, '0') +
      '°',
  )
  let order = orders[s.contract],
    title,
    desc,
    value
  if (s.creative || s.completed || !order) {
    title = s.completed ? 'Crater restored' : 'Restoration · ' + count(s, 'garden') + ' / 3 domes'
    desc = fx((s.cleared * 100) / CELLS, 2) + '% of Jezero cleared'
    value = s.cleared / CELLS
  } else if (!s.kit && s.cash >= tools[1][1]) {
    title = 'Upgrade available'
    desc = 'Workshop · Unlock Twin cyclone'
    value = 1
  } else if (s.shipped >= 100 * KG && !s.levels.rover && s.cash >= 430) {
    title = 'Vehicle available'
    desc = 'Workshop · Research Nomad'
    value = 1
  } else if (s.shipped >= 60 * KG && !s.drones.length && s.cash >= 235) {
    title = 'Automation available'
    desc = 'Build · Deploy a skimmer'
    value = 1
  } else if (
    s.shipped > 200 * KG &&
    count(s, 'garden') < 3 &&
    s.samples[3] >= (count(s, 'garden') + 1) * 240 &&
    s.cash >= price(s, 'garden')
  ) {
    title = 'Restoration project'
    desc = 'Build biosphere ' + (count(s, 'garden') + 1) + ' of 3'
    value = count(s, 'garden') / 3
  } else {
    title = order[2] + ' · +' + order[1] + ' CR'
    desc = 'Ship ' + fx(s.shipped / KG) + ' / ' + num(order[0]) + ' kg'
    value = s.shipped / (order[0] * KG)
  }
  if (!s.completed && !s.creative && !order && count(s, 'garden') < 3) {
    title = 'Atmosphere restoration'
    desc = 'Build ' + count(s, 'garden') + ' / 3 biospheres'
    value = count(s, 'garden') / 3
  }
  set('taskLabel', title)
  set('task', desc)
  bar('taskBar', value)
  let prompt = ''
  if (build)
    prompt =
      '<b>' +
      plans[build][0] +
      '</b> · ' +
      (placeOK(s, ...Object.values(locationAhead()))
        ? touch
          ? 'Tap sweep to place'
          : 'Click to place'
        : 'Find open ground') +
      ' · B cancels'
  else if (full && !ready)
    prompt = 'Tank full · Approach the <b>depot</b> or ' + (touch ? 'tap Hex' : 'press M') + ' to travel'
  else if (n && ready && (full || (!p.down && n >= 10)))
    prompt = (touch ? 'Tap the credit icon' : labelKey('E')) + ' Sell <b>' + fx(n / KG, 2) + ' kg</b>'
  else if (n >= 100 && s.shipped === 0 && !ready)
    prompt = 'Move toward the <b>depot</b> and ' + (touch ? 'tap credits' : 'press E')
  else if (stall > 0.52 && p.down && !full) prompt = 'Clean patch · Move the ring to red dust'
  else if (!s.cleared && !p.car)
    prompt = touch
      ? 'Move with the stick and hold the wind button'
      : 'Hold <b>left click</b> or ' + labelKey('F') + ' and move to sweep'
  else if (ready && !n && s.shipped && s.cash >= 75 && !s.kit)
    prompt = 'Open ' + (touch ? 'Workshop' : labelKey('U')) + ' to upgrade'
  else if (p.car && !p.down)
    prompt = touch ? 'Drive with the stick · Hold sweep' : 'W/S drive · A/D steer · Hold to sweep'
  else if (Math.max(Math.abs(p.x), Math.abs(p.z)) > 47) prompt = 'Survey boundary · Turn back'
  html('prompt', prompt)
  html(
    'bindings',
    p.car
      ? '<kbd>V</kbd> Exit rover <kbd>E</kbd> Sell <kbd>M</kbd> Map'
      : '<kbd>WASD</kbd> Move <kbd>E</kbd> Sell <kbd>R</kbd> Scan <kbd>M</kbd> Map' +
          (s.levels.rover ? ' <kbd>V</kbd> Rover' : ''),
  )
  let tags = ''
  function tag(b, title, h = 3, col = '') {
    let q = game.project(b, h)
    if (q.x * innerWidth < 355) q.y = Math.max(q.y, Math.min(0.47, 213 / innerHeight))
    tags +=
      '<div class="tag" style="left:' +
      q.x * 100 +
      '%;top:' +
      q.y * 100 +
      '%;' +
      col +
      '">' +
      (q.side === -1 ? '‹ ' : '') +
      title +
      ' · ' +
      Math.round(dist(b, p)) +
      ' m' +
      (q.side === 1 ? ' ›' : '') +
      '</div>'
  }
  if (d > 3 || !ready) tag(hub, 'Depot', hub.type === 'hub' ? 2.25 : 2.07)
  if (waypoint) tag(waypoint, 'Target', 1.4, 'color:#ffad74')
  for (let q of players) if (q.id !== p.id && dist(q, p) < 28) tag(q, 'P' + q.id, 2.2)
  html('markers', tags)
}
let last = 0,
  lastDraw = 0,
  lastHud = 0
window.addEventListener('resize', () => (needsFrame = true))
function tick(t) {
  requestAnimationFrame(tick)
  if (document.hidden) return
  let dt = Math.min(0.15, Math.max(0, (t - last) / 1000))
  last = t
  let live = p && !panel
  if (live) {
    move(dt)
    if (mode === 'crew') {
      if (t - netTime > 49) {
        sendPose()
        netTime = t
      }
    } else {
      acc += dt
      while (acc >= 0.05) {
        sim.update(0.05, [p])
        acc -= 0.05
      }
      if (sim.delta.length) {
        dirty = true
        sim.delta.length = 0
      }
      processEvents()
      if (t - lastSave > 5000) {
        save()
        lastSave = t
      }
    }
    let n = load(p)
    stall = p.down && n === prevLoad ? stall + dt : 0
    prevLoad = n
  }
  mix(
    settings.sound ? settings.volume : 0,
    live && p.down && stall < 0.25 && load(p) < capacity(s, p),
    live && p.car && Math.abs(speed) > 0.4,
    live,
  )
  if (!needsFrame && ((panel && mode !== 'crew') || (!p && (settings.still || t - lastDraw < 40)))) return
  needsFrame = false
  lastDraw = t
  game.render(dt * (p ? 1 : 2.4), sim, p, {
    speed,
    hop,
    dirty,
    players,
    still: settings.still,
    build,
    loc: build && locationAhead(),
    scan,
    cycle: settings.cycle,
    torch: settings.torch,
    idle: stall > 0.23,
  })
  dirty = false
  if (p && (t - lastHud >= 60 || !lastHud)) {
    hud()
    lastHud = t
  }
}
requestAnimationFrame(tick)
