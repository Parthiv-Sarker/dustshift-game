import * as T from 'three'
import { hexLayout as layout, ground, clamp, H } from './sim.js'

// Terrain-local coordinates prevent outlines floating above hills. Each centre
// is one of two regularly spaced point lattices, offset by half a period.
export const tileShader = `
uniform sampler2D tileProgress;
uniform float showTiles;
const vec2 hexPeriod=vec2(${layout.pitch},${layout.stride * 2});
vec2 hexCenter(vec2 p){
  vec2 u=clamp(p,vec2(-${H - 0.0001}),vec2(${H - 0.0001}))/hexPeriod;
  vec2 a=floor(u+.5)*hexPeriod;
  vec2 b=(floor(u)+.5)*hexPeriod;
  return dot(p-a,p-a)<=dot(p-b,p-b)?a:b;
}
vec3 paintTiles(vec3 base, vec2 p, vec2 cursor, float ring){
  vec2 center=hexCenter(p), rel=abs(p-center);
  float span=hexPeriod.x*.5-max(rel.x,dot(rel,vec2(.5,.866025404)));
  float aa=max(.001,length(vec2(dFdx(span),dFdy(span))));
  float distToCamera=length(p-cameraPosition.xz);
  float fade=showTiles*(1.-smoothstep(12.,28.,distToCamera));
  if(fade<=0. || max(abs(p.x),abs(p.y))>${H}.0) return base;
  vec2 coord=floor(center/hexPeriod*vec2(1.,2.)+.001)+vec2(${layout.halfX}.0,${layout.halfZ}.0);
  float progress=texture2D(tileProgress,(coord+.5)/vec2(${layout.cols}.0,${layout.rows}.0)).r*2.55;
  float selected=1.-step(.01,distance(center,hexCenter(cursor)));
  float started=step(.001,progress);
  float done=step(.999,progress);
  vec3 amber=vec3(1.,.46,.079);
  vec3 mint=vec3(.068,1.,.625);
  vec3 ink=mix(mix(vec3(1.,.86,.68),amber,max(started,selected)),mint,done);
  float path=1.-smoothstep(.0,.016+aa*1.28+selected*.017,span);
  float alpha=clamp(.031/max(.001,aa),.21,1.);
  float light=(.57+.15*started+.4*selected+.12*done)*path*alpha;
  float bloom=1.-smoothstep(0.,.22,span);
  float accent=.064*selected+.043*done+bloom*(.084*started+.16*selected+.17*done);
  // Reveal the final specks so 99% can be finished even on a bright ice seam.
  if(progress>.899 && done<.5 && distToCamera<10.){
    vec2 cellXY=floor(p*4.)+.5;
    vec2 samplePos=cellXY*.25;
    float uncleared=1.-texture2D(cleared,samplePos/96.+.5).r;
    float dotMask=1.-smoothstep(.034,.066,length(p-samplePos));
    accent+=dotMask*uncleared*.74;
  }
  vec3 area=mix(base,ink,accent*fade*(1.-ring));
  return mix(area,ink*(1.+.3*selected),min(.98,light*fade)*(1.-.74*ring));
}
`

// Build an atlas once. Labels use a single instanced draw call and depth-test
// against rocks, buildings, rovers and the ground.
function labelAtlas() {
  const w = 144,
    h = 72,
    canvas = document.createElement('canvas')
  canvas.width = w * 16
  canvas.height = h * 7
  const ctx = canvas.getContext('2d')
  for (let i = 0; i <= 100; i++) {
    ctx.save()
    ctx.translate((i % 16) * w + 72, Math.floor(i / 16) * h + 36)
    const c = i === 100 ? '#89ffe1' : i > 0 ? '#ffba62' : '#fff3dd'
    const half = i === 100 ? 67 : i < 10 ? 42 : 52
    ctx.beginPath()
    ctx.moveTo(-half, -27)
    ctx.lineTo(half - 9, -27)
    ctx.lineTo(half, -18)
    ctx.lineTo(half, 19)
    ctx.lineTo(half - 8, 27)
    ctx.lineTo(-half, 27)
    ctx.closePath()
    ctx.fillStyle = 'rgba(18,17,22,.87)'
    ctx.fill()
    ctx.strokeStyle = i ? c : '#ffefd486'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = c
    ctx.font = 'bold 36px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(i + '%', i === 100 ? 13 : 0, -2)
    if (i === 100) {
      ctx.beginPath()
      ctx.moveTo(-55, -3)
      ctx.lineTo(-48, 4)
      ctx.lineTo(-35, -11)
      ctx.strokeStyle = c
      ctx.lineWidth = 5
      ctx.stroke()
    }
    if (i > 0 && i < 100) {
      ctx.fillStyle = '#ffffff47'
      ctx.fillRect(-half + 8, 18, half * 2 - 16, 4)
      ctx.fillStyle = c
      ctx.fillRect(-half + 8, 18, ((half * 2 - 16) * i) / 100, 4)
    }
    ctx.restore()
  }
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  return t
}

export function createLabels(scene) {
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3),
  )
  geo.setIndex([0, 1, 2, 0, 2, 3])
  const origins = new T.InstancedBufferAttribute(new Float32Array(layout.tiles.length * 3), 3)
  const data = new T.InstancedBufferAttribute(new Float32Array(layout.tiles.length * 4), 4)
  origins.setUsage(T.DynamicDrawUsage)
  data.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('anchor', origins)
  geo.setAttribute('info', data)
  let screen = { value: new T.Vector2() }
  const m = new T.ShaderMaterial({
    uniforms: { atlas: { value: labelAtlas() }, screen },
    depthWrite: false,
    transparent: true,
    vertexShader: `
   attribute vec3 anchor;
   attribute vec4 info;
   uniform vec2 screen;
   varying vec2 uvLabel;
   varying float visibility;
   void main(){
     vec4 clip=projectionMatrix*viewMatrix*vec4(anchor,1.);
     vec2 pixel=position.xy*vec2(2.,1.)*info.y+vec2(0.,info.w);
     clip.xy+=pixel*2./screen*clip.w;
     gl_Position=clip;
     vec2 cell=vec2(mod(info.x,16.),6.-floor(info.x/16.));
     uvLabel=(cell+position.xy+.5)/vec2(16.,7.);
     visibility=info.z;
   }`,
    fragmentShader: `
   uniform sampler2D atlas;
   varying vec2 uvLabel;
   varying float visibility;
   void main(){
     vec4 c=texture2D(atlas,uvLabel);
     gl_FragColor=vec4(c.rgb,c.a*visibility);
     #include <colorspace_fragment>
   }`,
  })
  const mesh = new T.Mesh(geo, m)
  mesh.renderOrder = 4
  mesh.frustumCulled = false
  scene.add(mesh)
  const centers = layout.tiles.map((h) => ({
    id: h.id,
    pos: new T.Vector3(h.labelX, ground(h.labelX, h.labelZ) + 0.16, h.labelZ),
  }))
  const ndc = new T.Vector3(),
    visible = []
  return function update(cam, p, hex, focus) {
    mesh.visible = !!p
    if (!p) return
    cam.updateMatrixWorld()
    const width = innerWidth,
      height = innerHeight,
      limit = p.car ? 21 : 15
    const active = layout.at(focus.x, focus.y)
    screen.value.set(width, height)
    visible.length = 0
    for (const o of centers) {
      const d = o.pos.distanceTo(cam.position)
      if (d > limit || d < 1.1) continue
      ndc.copy(o.pos).project(cam)
      if (ndc.z > 1 || ndc.z < 0 || Math.abs(ndc.x) > 1.04 || Math.abs(ndc.y) > 1.02) continue
      o.value = hex.percent[o.id]
      o.chosen = o.id === active
      o.rank = (o.chosen ? -100 : o.value > 0 ? -5 : 0) + d
      o.px = ndc.x * width * 0.5
      o.py = ndc.y * height * 0.5
      const near = clamp((limit - d) / (limit - 4), 0, 1)
      o.size = (width < 650 ? 21 : 23) + near * 7 + (o.chosen ? 7 : 0)
      o.opacity = clamp((limit - d) / 3, 0, 1) * (o.chosen ? 1 : 0.54 + 0.42 * near)
      o.dy =
        Math.abs(o.px) < o.size + 9 && Math.abs(o.py) < o.size * 0.5 + 12
          ? (o.py > 0 ? 1 : -1) * (o.size * 0.5 + 16) - o.py
          : 0
      o.py += o.dy
      if (Math.abs(o.px) + o.size * 0.83 > width / 2 || Math.abs(o.py) + o.size * 0.42 > height / 2)
        continue
      visible.push(o)
    }
    visible.sort((a, b) => a.rank - b.rank)
    let n = 0
    for (let i = 0; i < visible.length; i++) {
      const v = visible[i]
      let overlap = false
      for (let j = 0; j < n; j++) {
        const u = visible[j]
        if (
          Math.abs(u.px - v.px) < (u.size + v.size) * 0.86 &&
          Math.abs(u.py - v.py) < (u.size + v.size) * 0.47
        ) {
          overlap = true
          break
        }
      }
      if (overlap) continue
      visible[n] = v
      origins.setXYZ(n, v.pos.x, v.pos.y, v.pos.z)
      data.setXYZW(n++, v.value, v.size, v.opacity, v.dy)
    }
    geo.instanceCount = n
    origins.needsUpdate = data.needsUpdate = true
  }
}
