import * as T from 'three'
import {
  field,
  N,
  cell,
  toPos,
  ore,
  ground,
  hub,
  target,
  radius,
  toolIndex,
  capacity,
  load,
  pads,
  dist,
  clamp,
  placeOK,
  nearest,
} from './sim.js'
import {
  group,
  vec,
  pi,
  tau,
  rover,
  base,
  station,
  robot,
  human,
  nozzle,
  box,
  cyl,
  ball,
  rod,
  fuse,
  cyan,
  orange,
  led,
  ivory,
  iron,
  dark,
  amber,
  glow,
} from './models.js'
import { createLabels } from './hex-view.js'
import { terrain } from './terrain.js'
export function view(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(45, innerWidth / innerHeight, 0.045, 520)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.autoClear = false
  const land = terrain(scene)
  const labels = createLabels(scene)
  const hero = rover(false, true)
  scene.add(hero)
  hero.scale.setScalar(0.885)
  hero.rotation.y = 2.36
  let quality = 1
  function resize(q = quality) {
    quality = q
    cam.aspect = innerWidth / innerHeight
    cam.updateProjectionMatrix()
    renderer.setPixelRatio(
      Math.min(devicePixelRatio * [0.67, 1, 1.25][q], [0.85, 1.25, 1.75][q], 2400 / innerWidth),
    )
    renderer.setSize(innerWidth, innerHeight, false)
    renderer.shadowMap.enabled = q !== 0
  }
  resize()
  window.addEventListener('resize', () => resize())
  const bay = base()
  scene.add(bay)
  bay.position.set(hub.x, 0, hub.z)
  let time = 0,
    worldTime = 0,
    sites = [],
    bots = [],
    friends = new Map(),
    ships = [],
    belts = [],
    ghost,
    ring,
    roverObj,
    ownMode = 0
  const items = group(scene),
    flock = group(scene),
    gunScene = new T.Scene(),
    eye = new T.PerspectiveCamera(56, 1, 0.01, 9)
  let gun,
    gunType = -1
  const key = new T.DirectionalLight(0xffd09b, 3.17)
  key.position.set(1, 3, -2)
  gunScene.add(key, new T.HemisphereLight(0xfff2e5, 0xd7794a, 1.91))
  const hologram = new T.MeshBasicMaterial({ transparent: true, opacity: 0.56, depthWrite: false })
  const outline = new T.Mesh(new T.CylinderGeometry(1.7, 1.7, 0.11, 32), hologram)
  scene.add(outline)
  outline.visible = false
  const fx = new Float32Array(140 * 3),
    dustGeo = new T.BufferGeometry()
  dustGeo.setAttribute('position', new T.BufferAttribute(fx, 3))
  const dust = new T.Points(
    dustGeo,
    new T.PointsMaterial({
      color: 0xffc380,
      size: 0.042,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
  )
  dust.frustumCulled = false
  scene.add(dust)
  const prefab = {}
  function copy(type) {
    if (!prefab[type])
      prefab[type] =
        type === 'human'
          ? human()
          : type === 'bot'
            ? robot()
            : type === 'car' || type === 'truck'
              ? rover(type === 'truck')
              : station(type)
    return prefab[type].clone()
  }
  function addBelt(a, b) {
    let line = group(items),
      len = dist(a, b),
      e = ground(b.x, b.z) - ground(a.x, a.z)
    line.position.set(a.x, ground(a.x, a.z) + 0.62, a.z)
    line.rotation.order = 'YXZ'
    line.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
    line.rotation.x = -Math.atan2(e, len)
    len = Math.hypot(len, e)
    box(line, dark, 0, 0, len / 2, 0.628, 0.131, len)
    for (let side of [-1, 1]) box(line, iron, 0.32 * side, 0.091, len / 2, 0.061, 0.139, len)
    for (let j = 1; j < len; j += 0.74) box(line, iron, 0, 0.074, j, 0.591, 0.037, 0.049)
    for (let j = 2; j < len; j += 3) box(line, iron, 0, -0.53, j, 0.154, 1.05, 0.15)
    fuse(line)
    const pkg = group(line)
    cyl(pkg, ivory, 0, 0.287, 0, 0.213, 0.4)
    cyl(pkg, orange, 0, 0.251, 0, 0.218, 0.14)
    fuse(pkg)
    belts.push({ pkg, len })
  }
  function reset() {
    for (let a of belts)
      a.pkg.parent.traverse((m) => {
        if (m.geometry) m.geometry.dispose()
      })
    items.clear()
    flock.clear()
    sites = []
    bots = []
    friends.clear()
    belts = []
    ships = []
    ownMode = 0
    roverObj = null
  }
  function launch(b) {
    if (!b || ships.length >= 5) return
    let pod = group(items, b.x, ground(b.x, b.z) + 2.3, b.z)
    cyl(pod, ivory, 0, 0.46, 0, 0.41, 0.913)
    cyl(pod, orange, 0, 0.97, 0, 0.401, 0.28, 16, 0, 0, 0.32)
    cyl(pod, iron, 0, 0.135, 0, 0.476, 0.168)
    cyl(pod, cyan, 0, -0.478, 0, 0.072, 0.98, 16, 0, 0, 4.4)
    fuse(pod)
    ships.push({ pod, age: 0 })
  }
  const movement = (obj, vel, dt, spin) => {
    for (let w of obj.children) {
      if (w.name === 'wheel') w.rotation.x -= vel * dt * 1.84
      if (w.name === 'brush' && spin) w.rotation.y += dt * 14
    }
  }
  function place(g, x, z, y = 0) {
    g.position.set(x, ground(x, z) + y, z)
  }
  function render(dt, sim, p, options = {}) {
    let { s, grid } = sim,
      menu = !p
    time += dt
    hero.visible = menu
    bay.visible = items.visible = flock.visible = !menu
    land.focus.value.w = 0
    land.scan.value = -20
    land.activeScan.value = 0
    outline.visible = dust.visible = false
    if (menu) {
      let a = cam.aspect,
        portrait = a < 1
      cam.fov = portrait ? 65 : 45
      cam.position.set(0, 1.37, portrait ? 2.4 + 4.79 / (a * 1.08) : 9.4 + Math.max(0, 1.63 - a) * 4.2)
      cam.rotation.set(portrait ? -0.238 : 0.018, 0, 0, 'YXZ')
      hero.position.set(portrait ? 0.31 : (cam.position.z - 2.4) * 0.189 * a, 0, 2.4)
      if (!options.still) hero.rotation.y = 2.36 + 0.044 * Math.sin(time * 0.35)
    } else {
      worldTime += dt
      let { speed = 0, hop = 0, build, scan = 0, players = [], still } = options,
        mode = p.car,
        run = p.down && load(p) < capacity(s, p) && !build
      cam.fov = mode ? 63 : 69
      cam.rotation.order = 'YXZ'
      let bob = still ? 0 : Math.sin(worldTime * 10) * Math.min(1, Math.abs(speed) * 0.18)
      if (mode !== ownMode) {
        if (roverObj) items.remove(roverObj)
        if (mode) {
          roverObj = copy(mode === 1 ? 'car' : 'truck')
          items.add(roverObj)
          if (mode === 2) roverObj.scale.set(1.37, 1.16, 1.23)
        }
        ownMode = mode
      }
      if (mode) {
        place(roverObj, p.x, p.z)
        const sx = Math.sin(p.a),
          cz = Math.cos(p.a),
          h = (u, v) => ground(p.x + cz * u + sx * v, p.z - sx * u + cz * v)
        roverObj.rotation.set(
          Math.atan2(h(0, -1.24) - h(0, 1.24), 2.48),
          p.a,
          Math.atan2(h(1.22, 0) - h(-1.22, 0), 2.44),
          'YXZ',
        )
        movement(roverObj, speed, dt, run)
        let range = cam.aspect < 0.95 ? 12.4 : mode === 2 ? 10.4 : 8.75,
          tilt = clamp(-p.pitch + 0.23, 0.33, 1.12)
        cam.position.set(
          p.x + Math.sin(p.a) * range * Math.cos(tilt),
          ground(p.x, p.z) + 1.38 + range * Math.sin(tilt),
          p.z + Math.cos(p.a) * range * Math.cos(tilt),
        )
        cam.rotation.set(-tilt + 0.061, p.a, 0, 'YXZ')
      } else {
        place(cam, p.x, p.z, 1.53 + hop + 0.031 * bob)
        cam.rotation.set(p.pitch, p.a, 0, 'YXZ')
        let idx = toolIndex(s, p)
        if (gunType !== idx) {
          if (gun) gunScene.remove(gun)
          gunType = idx
          gun = prefab['gun' + idx] ??= nozzle(idx)
          gunScene.add(gun)
        }
        eye.aspect = cam.aspect
        eye.updateProjectionMatrix()
        const narrow = Math.min(1, cam.aspect / 1.14),
          sway = still ? 0 : Math.sin(worldTime * 1.36) * 0.006
        let sweep = run && !still ? Math.sin(worldTime * 11) * 0.047 : 0
        gun.scale.setScalar(0.74 * narrow)
        gun.position.set(
          (0.318 * Math.min(1.4, cam.aspect) + sweep) * Math.min(1, cam.aspect * 1.8),
          -0.349 + sway + bob * 0.019 - (1 - narrow) * 0.037,
          -0.837 + sweep * 0.3,
        )
        gun.rotation.set(0.077 + bob * 0.016, 0.354 + sweep * 0.55, -0.095 + bob * 0.029)
      }
      let a = target(s, p)
      if (build) {
        a = options.loc
        outline.visible = true
        place(outline, a.x, a.z, 0.12)
        hologram.color.set(placeOK(s, a.x, a.z) ? 0x69ffe1 : 0xff3922)
      }
      land.focus.value.set(a.x, a.z, build ? 1.765 : radius(s, p), 1)
      land.scan.value = scan ? (5 - scan) * 13 : -20
      land.activeScan.value = scan > 0 ? 1 : 0
      land.pulse.value = run ? 1 : 0
      if (run && !still && !options.idle) {
        dust.visible = true
        for (let j = 0; j < fx.length; j += 3) {
          let f = (time * 1.73 + j * 0.242673) % 1,
            phi = j * 4.563,
            r = (1 - f) * radius(s, p) * (0.3 + ((j * 31) % 100) / 142)
          fx[j] = a.x + Math.cos(phi) * r + (p.x - a.x) * f * f
          fx[j + 2] = a.z + Math.sin(phi) * r + (p.z - a.z) * f * f
          fx[j + 1] = ground(fx[j], fx[j + 2]) + f * (mode ? 0.6 : 1.18) + Math.sin(f * pi) * 0.41
        }
        dustGeo.attributes.position.needsUpdate = true
      }
      while (sites.length < s.sites.length) {
        let b = s.sites[sites.length]
        sites.push(b)
        if (b.type === 'hub') continue
        let obj = copy(b.type)
        items.add(obj)
        place(obj, b.x, b.z)
        if (b.type === 'forge' || b.type === 'press')
          addBelt(b.type === 'press' ? s.sites.find((a) => a.type === 'forge') : hub, b)
      }
      s.drones.forEach((b, i) => {
        if (!bots[i]) {
          bots[i] = copy('bot')
          items.add(bots[i])
        }
        place(bots[i], b.x, b.z, 0.273 + 0.052 * Math.sin(time * 3 + i))
        bots[i].rotation.y = b.a
      })
      for (let [id, obj] of friends)
        if (!players.some((q) => q.id === id && q.car === obj.userData.mode)) {
          flock.remove(obj)
          friends.delete(id)
        }
      for (let q of players)
        if (q.id !== p.id) {
          if (!friends.has(q.id)) {
            let o = copy(q.car === 2 ? 'truck' : q.car ? 'car' : 'human')
            o.userData.mode = q.car
            friends.set(q.id, o)
            flock.add(o)
          }
          let o = friends.get(q.id)
          place(o, q.x, q.z)
          o.rotation.y = q.a
        }
      belts.forEach(({ pkg, len }, i) => {
        let cargo = s.queue.find((q) => s.t >= q.start + 2 * i && s.t < q.start + 2 * (i + 1))
        pkg.visible = !!cargo
        if (cargo) pkg.position.z = len * clamp((s.t - cargo.start - 2 * i) * 0.5, 0, 1)
      })
      for (let a of [...ships]) {
        a.age += dt
        a.pod.position.y += dt * (1.6 + a.age * a.age * 7)
        if (a.age > 3.44) {
          items.remove(a.pod)
          a.pod.traverse((m) => m.geometry?.dispose())
          ships.splice(ships.indexOf(a), 1)
        }
      }
    }
    cam.updateProjectionMatrix()
    land.update(
      cam,
      time,
      dt,
      grid,
      options.dirty,
      menu,
      options.still,
      s,
      options.cycle,
      options.torch,
      sim.hex,
    )
    labels(cam, p, sim.hex, land.focus.value)
    renderer.clear()
    renderer.render(scene, cam)
    if (!menu && !p.car && !options.build) {
      renderer.clearDepth()
      renderer.render(gunScene, eye)
    }
  }
  function project(a, y = 3) {
    let v = vec(a.x, ground(a.x, a.z) + y, a.z),
      temp = v.clone().applyMatrix4(cam.matrixWorldInverse)
    v.project(cam)
    if (temp.z > -0.05) v.x = temp.x < 0 ? -2 : 2
    return {
      x: clamp((1 + v.x) * 0.5, innerWidth < 550 ? 0.15 : 0.084, innerWidth < 550 ? 0.85 : 0.916),
      y: temp.z > -0.05 ? 0.42 : clamp((1 - v.y) * 0.5, 0.24, 0.74),
      side: v.x < -0.91 ? -1 : v.x > 0.91 ? 1 : 0,
    }
  }
  return { render, resize, reset, project, launch }
}
