let ctx, out, wind, fan, motor
export function audioStart() {
  try {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume()
      return
    }
    ctx = new AudioContext()
    out = ctx.createGain()
    out.gain.value = 0
    out.connect(ctx.destination)
    const samples = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
      arr = samples.getChannelData(0)
    for (let i = 0; i < arr.length; i++) arr[i] = Math.random() * 2 - 1
    function loop(freq, noise = true) {
      let o = noise ? ctx.createBufferSource() : ctx.createOscillator(),
        g = ctx.createGain(),
        f = ctx.createBiquadFilter()
      if (noise) o.buffer = samples
      else {
        o.type = 'triangle'
        o.frequency.value = freq
      }
      o.loop = true
      f.type = 'lowpass'
      f.frequency.value = freq
      g.gain.value = 0
      o.connect(f)
      f.connect(g)
      g.connect(out)
      o.start()
      return g
    }
    wind = loop(384)
    fan = loop(1870)
    motor = loop(89, false)
  } catch {}
}
export function mix(volume, run, drive, playing) {
  if (!ctx || !motor) return
  for (let [node, v] of [
    [out, volume],
    [wind, playing ? 0.21 : 0],
    [fan, run ? 0.33 : 0],
    [motor, drive ? 0.135 : run ? 0.046 : 0],
  ]) {
    let g = node.gain
    if (node.last !== v) {
      node.last = v
      g.setTargetAtTime(v, ctx.currentTime, 0.085)
    }
  }
}
export function chime(type) {
  if (!ctx) return
  let notes = {
    warn: [152, 110],
    reward: [392, 494, 587, 784],
    coin: [622, 933],
    win: [330, 392, 494, 659, 784, 988],
    scan: [1175, 1760],
    car: [156, 235],
    warp: [265, 529],
    tap: [505],
  }[type] || [466, 698]
  notes.forEach((freq, i) => {
    let o = ctx.createOscillator(),
      g = ctx.createGain(),
      t = ctx.currentTime + i * 0.096
    o.type = 'sine'
    o.frequency.value = freq
    o.connect(g)
    g.connect(out)
    g.gain.setValueAtTime(0.001, t)
    g.gain.exponentialRampToValueAtTime(0.132, t + 0.009)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25)
    o.start(t)
    o.stop(t + 0.26)
  })
}
