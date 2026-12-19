import * as T from 'three'
import { tileShader } from './hex-view.js'
import { N, W, H, ore, ground, clamp, hexLayout } from './sim.js'
import {
  vec,
  group,
  pi,
  tau,
  box,
  cyl,
  rod,
  fuse,
  orange,
  ivory,
  iron,
  dark,
  tail,
  habitat,
  panel,
} from './models.js'
export function rng(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
function noiseTexture() {
  const n = 512,
    random = rng(794),
    arr = new Uint8Array(n * n * 4),
    f = new Float32Array(n * n)
  for (let k = 4; k <= n; k *= 2) {
    let grid = Float32Array.from({ length: k * k }, random),
      amp = 0.32 * (4 / k) ** 0.36
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        let x = (i * k) / n,
          z = (j * k) / n,
          a = x | 0,
          b = z | 0,
          u = (a + 1) % k,
          v = (b + 1) % k
        x -= a
        z -= b
        x *= x * (3 - 2 * x)
        z *= z * (3 - 2 * z)
        f[i + j * n] +=
          amp *
          ((grid[a + b * k] * (1 - x) + grid[u + b * k] * x) * (1 - z) +
            (grid[a + v * k] * (1 - x) + grid[u + v * k] * x) * z -
            0.5)
      }
  }
  for (let i = 0; i < n * n; i++) {
    arr[4 * i] = clamp((f[i] * 1.64 + 0.5) * 255, 0, 255)
    arr[4 * i + 1] = random() * 255
    arr[4 * i + 2] = Math.min(255, (0.51 + f[i] * 0.91 + 0.28 * (random() - 0.5)) * 255)
    arr[4 * i + 3] = 255
  }
  let tex = new T.DataTexture(arr, n, n)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipMapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}
const skyFrag = `
uniform vec3 sun;uniform float day,life;uniform sampler2D wind;uniform float t;varying vec3 dir;
void main(){
 vec3 rd=normalize(dir);
 float h=max(0.,rd.y),d=length(sun-rd);
 vec3 sky=mix(vec3(1.,.636,.356),vec3(.808,.307,.139),smoothstep(0.,.48,h));
 sky=mix(sky,vec3(.182,.128,.179),smoothstep(.24,.93,h));
 float haze=texture2D(wind,rd.xz/(h+.22)*vec2(.25,.74)+t*.0009).r;
 float haze2=texture2D(wind,rd.xz/(h+.14)*vec2(.28,1.4)).r;
 sky+=.17*smoothstep(.44,.8,haze*.72+haze2*.28)*vec3(.88,.66,.56);
 sky+=vec3(.35,.405,.316)*exp(-3.66*d)+vec3(.37,.35,.29)*exp(-10.*d);
 sky+=vec3(.85,.8,.74)*(1.-smoothstep(.041,.044,d));
 float stars=texture2D(wind,rd.xz/(h+.34)*.55).g;
 vec3 night=mix(vec3(.265,.176,.255),vec3(.038,.059,.127),smoothstep(.0,.33,h));
 night+=smoothstep(.844,.99,stars)*smoothstep(.052,.35,h)*.83;
 sky=mix(sky,vec3(.298,.74,.91)+vec3(.52,.23,.13)*exp(-d*3.),life*.43*smoothstep(.11,.58,h));
 sky=mix(night,sky,day);
 vec3 moon=normalize(vec3(-.22,.311,-1.));
 float m=length(rd-moon);
 if(m<.041){vec3 normal=normalize(rd-moon-moon*sqrt(.041*.041-m*m));
  float a=max(dot(normal,normalize(vec3(1.,.65,.37))),0.);
  sky=mix(sky,vec3(.50,.258,.211)+a*vec3(.68,.57,.42)*(.5+texture2D(wind,rd.xy*5.).r),.67);
 }
 gl_FragColor=vec4(sky,1.);
}`
const mapFrag = `
vec2 p=vGround.xz;
vec2 uv0=p/96.+.5;
vec3 wind0=texture2D(wind,p*.034).rgb;
vec3 grit=texture2D(wind,p*.32).rgb;
float curl=sin(p.x*2.9+p.y*1.16+wind0.r*14.);
float ripple=sin(p.x*7.+p.y*17.+wind0.r*29.+grit.r*3.);
vec2 uvw=uv0+.0017*(grit.rb-.5);
float cover=texture2D(cleared,uvw).r*smoothstep(.0,.002,.5-max(abs(uv0.x-.5),abs(uv0.y-.5)));
float mineral=texture2D(vein,uvw).r;
vec3 rust=mix(vec3(.235,.045,.018),vec3(.92,.341,.105),wind0.r*.93+grit.r*.24-.07);
rust*=.65+.5*grit.g+.18*wind0.g+.14*grit.r+.07*ripple+.03*curl;
vec3 rock=mix(vec3(.083,.13,.157),vec3(.305,.149,.091),smoothstep(.1,.32,mineral));
rock=mix(rock,vec3(.491,.396,.31),smoothstep(.41,.66,mineral));
rock=mix(rock,vec3(.199,.68,.837),smoothstep(.81,.96,mineral));
rock*=.54+grit.r*.72+.3*wind0.b+.16*grit.g+.18*smoothstep(.84,.89,grit.g);
vec3 land=mix(rust,rock,cover);
float zone=1.-smoothstep(2.,8.4+grit.r*2.,min(distance(p,domeA),min(distance(p,domeB),distance(p,domeC))));
land=mix(land,vec3(.12,.35,.083)*(.7+grit.b),zone*cover*.92);
float shine=smoothstep(.93,.963,mineral)*cover;
float edge=48.-max(abs(p.x),abs(p.y));
float horizon=1.-smoothstep(5.,24.,distance(cameraPosition,vGround));
float rim=(1.-smoothstep(.02,.078,abs(edge)))*horizon;
land+=vec3(.9,.43,.02)*rim;
float r=distance(p,focus.xy),w=max(.017,fwidth(r));
float ring=(1.-smoothstep(.009,w+.022,abs(r-focus.z)))*focus.w;
float sweep=1.-smoothstep(.07,.16,abs(distance(p,cameraPosition.xz)-scan));
vec3 signal=mix(vec3(.76,1.,.99),vec3(.12,1.,.98),pulse);
land=mix(land,signal*1.8,ring*.84);
land+=vec3(.03,.48,.68)*sweep*step(0.,scan);
land+=vec3(.09,.55,.79)*shine*(.21+activeScan*.94);
diffuseColor.rgb=land;
`
export function terrain(scene) {
  let random = rng(373),
    wind = noiseTexture(),
    sun = vec(0.472, 0.277, -1).normalize(),
    time = { value: 0 },
    day = { value: 1 },
    life = { value: 0 }
  let sky = new T.Mesh(
    new T.SphereGeometry(405, 40, 30),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { wind: { value: wind }, sun: { value: sun }, t: time, day, life },
      vertexShader:
        'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: skyFrag,
    }),
  )
  sky.renderOrder = -3
  scene.add(sky)
  let sunLight = new T.DirectionalLight(0xffe1ba, 3.62)
  sunLight.castShadow = true
  sunLight.shadow.mapSize.set(2048, 2048)
  sunLight.shadow.bias = -0.00026
  sunLight.shadow.normalBias = 0.025
  sunLight.shadow.radius = 2
  Object.assign(sunLight.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 110 })
  const ambient = new T.HemisphereLight(0xffe2cc, 0xcd7753, 1.32)
  scene.add(sunLight, sunLight.target, ambient)
  const lamp = new T.SpotLight(0xfff4d8, 0, 22, 0.58, 0.65, 1.32)
  scene.add(lamp, lamp.target)
  const dusk = new T.Color(0x433853),
    morning = new T.Color(0xf6a26d)
  const glowSky = new T.Color(0xffe2cc),
    nightSky = new T.Color(0x899def)
  let fill = new T.DirectionalLight(0xc2dafa, 1.09)
  fill.position.set(-4, 4, 3)
  scene.add(fill)
  scene.fog = new T.FogExp2(0xf6a26d, 0.0148)
  function data(buffer) {
    let t = new T.DataTexture(buffer, N, N, T.RedFormat)
    t.magFilter = t.minFilter = T.LinearFilter
    t.needsUpdate = true
    return { value: t }
  }
  let cleared = data(new Uint8Array(N * N)),
    focus = { value: new T.Vector4(0, 0, 0, 0) },
    pulse = { value: 0 },
    scan = { value: -20 },
    activeScan = { value: 0 }
  let domes = [0, 1, 2].map(() => ({ value: new T.Vector2(500, 500) }))
  const percents = new T.DataTexture(
    new Uint8Array(hexLayout.cols * hexLayout.rows),
    hexLayout.cols,
    hexLayout.rows,
    T.RedFormat,
  )
  percents.magFilter = percents.minFilter = T.NearestFilter
  percents.needsUpdate = true
  const showTiles = { value: 0 }
  let uni = {
    tileProgress: { value: percents },
    showTiles,
    domeA: domes[0],
    domeB: domes[1],
    domeC: domes[2],
    wind: { value: wind },
    cleared,
    vein: data(ore.map((v) => v * 85)),
    focus,
    pulse,
    scan,
    activeScan,
  }
  let sand = new T.MeshStandardMaterial({ roughness: 0.91 })
  sand.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni)
    sh.vertexShader =
      'varying vec3 vGround;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround=position;')
    sh.fragmentShader =
      'varying vec3 vGround;uniform sampler2D wind,cleared,vein;uniform vec4 focus;uniform vec2 domeA,domeB,domeC;uniform float pulse,scan,activeScan;\n' +
      tileShader +
      sh.fragmentShader
        .replace('#include <map_fragment>', mapFrag)
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight=paintTiles(outgoingLight,p,focus.xy,ring);\n#include <opaque_fragment>',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
    vec3 dv=vec3((grit.b-.5)*.29+ripple*.038,(grit.r-.5)*.09,(grit.g-.5)*.23+ripple*.065);
    normal=normalize(normal+mat3(viewMatrix)*dv);
   `,
        )
  }
  let bed = new T.PlaneGeometry(170, 170, 182, 182)
  bed.rotateX(-pi * 0.5)
  let pos = bed.attributes.position
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      z = pos.getZ(i),
      l = clamp((Math.max(Math.abs(x), Math.abs(z)) - 48) / 17, 0, 1)
    pos.setY(i, ground(x, z) + l * (2 + Math.sin(x * 0.32) + Math.sin(z * 0.33) + random() * 0.8))
  }
  bed.computeVertexNormals()
  let groundMesh = new T.Mesh(bed, sand)
  groundMesh.receiveShadow = true
  scene.add(groundMesh)
  // Multiple eroded escarpments, with ledges and talus below the caprock.
  for (let k = 0; k < 4; k++) {
    let radius = [69, 90, 123, 173][k],
      col = [0xa94d31, 0xa24c38, 0x974536, 0x914438][k]
    let pts = [],
      idx = [],
      colors = [],
      n = 640,
      levels = 10,
      base = new T.Color(col)
    for (let i = 0; i <= n; i++) {
      let a = (i * tau) / n,
        rough =
          0.4 * Math.sin(16 * a + k * 31) +
          0.24 * Math.cos(33 * a + k * 11) +
          0.21 * Math.sin(81 * a) +
          0.27 * random()
      let massif =
        0.49 + 0.29 * Math.sin(a * 6 + k * 9.5) + 0.128 * Math.cos(a * 14 + 5 * k) + rough * 0.141
      let rise = Math.max(0.09, massif)
      let height = (k * 10 + 18) * rise ** 1.53 + 1.81 * rough + 2
      let r = radius + Math.sin(a * 14 + k) * 4 + Math.sin(3 * a + 4 * k) * 7 + rough * 2
      for (let j = 0; j < levels; j++) {
        let t = j / (levels - 1)
        let rad =
          r +
          (j === 0 ? -12 : (1 - Math.exp(-t * 4)) * 12) +
          [0, 0, 1, 2, 2.4, 2.6, 4, 4.4, 4.4, 5.1][j] * massif +
          random() * 0.64
        let y = j === 0 ? -5 : height * t + (random() - 0.5) * 1.04
        pts.push(Math.cos(a) * rad, y, Math.sin(a) * rad)
        let v = (0.65 + random() * 0.29 + 0.36 * t) * [1, 1, 1, 0.98, 0.9, 1, 0.86, 1.14, 0.95, 1.02][j]
        colors.push(base.r * v, base.g * v, base.b * v)
        if (i && j) {
          let h = i * levels + j
          idx.push(h - levels - 1, h - 1, h, h - levels - 1, h, h - levels)
        }
      }
    }
    let geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    let hill = new T.Mesh(
      geo,
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true }),
    )
    scene.add(hill)
  }
  // Irregular volcanic stones, instanced per rock type.
  for (let j = 0; j < 6; j++) {
    let shape = new T.DodecahedronGeometry(1, j < 4 ? 0 : 1),
      arr = shape.attributes.position
    for (let i = 0; i < arr.count; i++) {
      let x = arr.getX(i),
        y = arr.getY(i),
        z = arr.getZ(i),
        f = 1 + 0.213 * Math.sin(x * 12 + y * 3 + j * 6 + z * 5)
      arr.setXYZ(i, x * f, Math.min(0.77, y * f), z * f)
    }
    shape.computeVertexNormals()
    let num = j < 4 ? 930 : 111,
      stones = new T.InstancedMesh(
        shape,
        new T.MeshStandardMaterial({ flatShading: true, roughness: 0.88 }),
        num,
      )
    let b = new T.Object3D(),
      c = new T.Color()
    for (let i = 0; i < num; i++) {
      let x = random() * 120 - 60,
        z = random() * 120 - 60,
        l = Math.max(Math.abs(x), Math.abs(z))
      let sc =
        j < 4 ? 0.019 + 0.131 * random() ** 3 : l > 47 ? 0.51 + random() * 3 : 0.12 + 0.42 * random() ** 2
      if (Math.abs(x) < 6 && z > -2 && z < 11) sc *= 0.32
      b.position.set(x, ground(x, z) - 0.067 * sc, z)
      b.rotation.set(random() * 0.48, random() * 6.28, random() * 0.61)
      b.scale.set(sc * (1 + random()), sc * (0.36 + 0.43 * random()), sc)
      b.updateMatrix()
      stones.setMatrixAt(i, b.matrix)
      c.setHex([0x96472f, 0x873b2c, 0x542925, 0x833b26, 0x773c2b, 0xad5733][i % 6])
      stones.setColorAt(i, c)
    }
    stones.receiveShadow = true
    stones.castShadow = true
    scene.add(stones)
  }
  let house = habitat()
  house.position.set(-10, ground(-10, -1), -1)
  scene.add(house)
  for (let i = 0; i < 4; i++) {
    let m = panel()
    m.position.set(8 + i * 3.71, ground(8 + i * 3.71, -10), -10)
    scene.add(m)
  }
  let rotors = []
  for (let [x, z, h] of [
    [-18, -18, 9],
    [-24, -16, 7],
    [9, -29, 9],
    [29, -27, 8],
    [-35, 22, 11],
  ]) {
    let a = group(scene, x, ground(x, z), z)
    cyl(a, ivory, 0, h / 2, 0, 0.311, h, 12, 0, 0, 0.5)
    cyl(a, orange, 0, 1.27, 0, 0.365, 0.76)
    box(a, ivory, 0, h, 0, 0.661, 0.623, 1.174, 0.15)
    cyl(a, tail, 0, h + 0.412, 0, 0.097, 0.123)
    fuse(a)
    let blade = group(a, 0, h, 0.71)
    rotors.push(blade)
    cyl(blade, orange, 0, 0, 0, 0.33, 0.43, 12, pi / 2)
    for (let i = 0; i < 3; i++) {
      let t = (i * tau) / 3
      rod(
        blade,
        ivory,
        [Math.cos(t) * 0.24, Math.sin(t) * 0.24, 0],
        [Math.cos(t) * 3.35, Math.sin(t) * 3.35, 0.05],
        0.11,
        4,
      )
      rod(
        blade,
        orange,
        [Math.cos(t) * 3.37, Math.sin(t) * 3.37, 0.04],
        [Math.cos(t) * 3.72, Math.sin(t) * 3.72, 0.05],
        0.105,
        4,
      )
    }
    fuse(blade)
  }
  let p0 = new Float32Array(1150 * 3)
  for (let i = 0; i < p0.length; i++) p0[i] = (random() - 0.5) * (i % 3 === 1 ? 12 : 38)
  let motes = new T.BufferGeometry(),
    points = new T.BufferAttribute(p0, 3)
  motes.setAttribute('position', points)
  let dust = new T.Points(
    motes,
    new T.PointsMaterial({
      size: 0.018,
      transparent: true,
      color: 0xffd39a,
      opacity: 0.53,
      depthWrite: false,
    }),
  )
  scene.add(dust)
  let lastGrid
  return {
    focus,
    pulse,
    scan,
    activeScan,
    sky,
    sunLight,
    update(cam, t, dt, grid, dirty, hero, still, state, cycle, torch, hex) {
      let phase = hero || !cycle ? 0 : state.t * 0.01047
      let altitude = 0.277 + 0.45 * Math.sin(phase)
      let light = hero ? 1 : clamp((altitude + 0.117) / 0.295, 0, 1)
      light = light * light * (3 - 2 * light)
      sun.set(0.472 + Math.sin(phase) * 0.52, altitude, -1).normalize()
      day.value = light
      sunLight.intensity = 3.62 * light
      let gardens = hero ? [] : state.sites.filter((b) => b.type === 'garden')
      life.value = gardens.length / 3
      for (let i = 0; i < 3; i++) domes[i].value.set(gardens[i]?.x ?? 500, gardens[i]?.z ?? 500)
      ambient.color.copy(nightSky).lerp(glowSky, light)
      ambient.intensity = 0.79 + 0.53 * light
      fill.intensity = 0.53 + 0.56 * light
      scene.fog.color.copy(dusk).lerp(morning, light)
      lamp.intensity = hero ? 0 : torch ? 36 : 22 * (1 - light)
      lamp.position.copy(cam.position)
      lamp.target.position.copy(lamp.position).add(cam.getWorldDirection(vec()))

      showTiles.value = hero ? 0 : 1
      if (lastGrid !== grid || dirty) {
        percents.image.data = hex.percent
        percents.needsUpdate = true
        cleared.value.image.data = grid
        cleared.value.needsUpdate = true
        lastGrid = grid
      }
      sky.position.copy(cam.position)
      time.value = t
      let size = hero ? 11 : 22
      if (sunLight.shadow.camera.top !== size) {
        Object.assign(sunLight.shadow.camera, { left: -size, right: size, top: size, bottom: -size })
        sunLight.shadow.camera.updateProjectionMatrix()
      }
      sunLight.target.position.copy(cam.position)
      sunLight.target.position.y = 0
      if (hero) sunLight.target.position.z -= 5
      sunLight.position.copy(sunLight.target.position).addScaledVector(sun, 52)
      if (!still) {
        for (let o of rotors) o.rotation.z += dt * 0.52
        for (let j = 0; j < p0.length; j += 3) {
          p0[j] -= dt * (1.09 + (j % 7) * 0.116)
          if (p0[j] < -19) p0[j] += 38
        }
        points.needsUpdate = true
      }
      dust.position.copy(cam.position)
    },
  }
}
