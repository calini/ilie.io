// Small synthesised sounds: nothing to download.
let ctx
const tone = (f, at, len, type = 'sine', vol = 0.16, to = f) => {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.02)
}
const SOUNDS = {
  pick: () => tone(620, 0, 0.07, 'triangle'),
  step: () => tone(420, 0, 0.04, 'triangle', 0.07),
  no: () => tone(170, 0, 0.16, 'square', 0.05, 110),
  spawn: () => [0, 0.05, 0.1].forEach(d => tone(300, d, 0.07, 'sine', 0.1, 420)),
  clear: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.28)),
  bonus: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.09, 0.45)),
  shuffle: () => [0, 1, 2, 3, 4, 5].forEach(i => tone(260 + (i % 3) * 110, i * 0.045, 0.06, 'triangle', 0.1)),
  remove: () => tone(700, 0, 0.35, 'sine', 0.14, 150),
  over: () => [392, 330, 262].forEach((f, i) => tone(f, i * 0.2, 0.4)),
}
export function play(name) {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state !== 'running') ctx.resume() // iOS suspends audio after a call or app switch
    SOUNDS[name]()
  } catch { /* sound is optional */ }
}
