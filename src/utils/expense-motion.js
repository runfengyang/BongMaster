/* Bencho-style motion helpers for the reimbursement tab.
   Sounds are synthesised with Web Audio; animations are CSS/Vue-driven. */

const STORAGE_KEY = 'bongmaster-expense-sound'

const readSoundOn = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

let soundOn = readSoundOn()
let ctx = null
const NOISE = new WeakMap()

export const isExpenseSoundOn = () => soundOn

export const setExpenseSoundOn = value => {
  soundOn = Boolean(value)
  try {
    localStorage.setItem(STORAGE_KEY, soundOn ? 'on' : 'off')
  } catch {
    // 本地存储受限时仅本次会话生效
  }
}

export const toggleExpenseSound = () => {
  setExpenseSoundOn(!soundOn)
  return soundOn
}

const SOUNDS = {
  tick: [{ hz: 196, to: 130, ms: 150, gain: 0.07, wave: 'sine', cut: 900 }],
  latch: [{ hz: 256, ms: 90, gain: 0.058, wave: 'square', cut: 2400, atk: 10 }],
  glint: [
    { hz: 2270, to: 2080, ms: 30, gain: 0.04, atk: 1, glide: 10 },
    { hz: 3370, to: 3100, ms: 26, gain: 0.032, atk: 1 },
    { hz: 4200, ms: 18, gain: 0.04, noise: 'bandpass', q: 1.2, atk: 1 },
    { hz: 520, to: 420, ms: 30, gain: 0.0096, atk: 1 }
  ],
  wisp: [{ hz: 660, to: 720, ms: 38, gain: 0.028, wave: 'sine' }],
  hush: [{ hz: 330, to: 247, ms: 88, gain: 0.03, wave: 'sine', cut: 720, atk: 8 }],
  plop: [
    { hz: 480, to: 300, glide: 18, ms: 23, gain: 0.064, atk: 1 },
    { hz: 600, to: 900, glide: 40, ms: 61, gain: 0.015, atk: 12 },
    { hz: 960, to: 600, glide: 18, ms: 18, gain: 0.016, atk: 1 }
  ],
  landed: [
    { hz: 330, to: 620, ms: 120, gain: 0.018, wave: 'triangle', cut: 1400, atk: 30 },
    { hz: 784, ms: 120, gain: 0.04, wave: 'sine', cut: 2600, atk: 4, at: 70 },
    { hz: 1047, ms: 130, gain: 0.04, wave: 'sine', cut: 2800, atk: 4, at: 140 },
    { hz: 1319, ms: 520, gain: 0.044, wave: 'sine', cut: 3000, atk: 5, at: 210 },
    { hz: 2638, ms: 320, gain: 0.007, wave: 'sine', atk: 8, at: 215 }
  ]
}

function noiseFor(c) {
  let b = NOISE.get(c)
  if (!b) {
    b = c.createBuffer(1, Math.floor(c.sampleRate * 2), c.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    NOISE.set(c, b)
  }
  return b
}

function schedule(c, notes, when, volume = 1, bend = 1) {
  for (const n of notes) {
    const t0 = when + (n.at ?? 0) / 1000
    const t1 = t0 + n.ms / 1000
    const tg = n.glide ? t0 + n.glide / 1000 : t1
    let src
    let head
    if (n.noise) {
      const s = c.createBufferSource()
      s.buffer = noiseFor(c)
      s.loop = true
      const f = c.createBiquadFilter()
      f.type = n.noise
      f.frequency.setValueAtTime(n.hz * bend, t0)
      if (n.to) f.frequency.exponentialRampToValueAtTime(n.to * bend, tg)
      if (n.q !== undefined) f.Q.value = n.q
      s.connect(f)
      src = s
      head = f
    } else {
      const o = c.createOscillator()
      o.type = n.wave ?? 'sine'
      o.frequency.setValueAtTime(n.hz * bend, t0)
      if (n.to) o.frequency.exponentialRampToValueAtTime(n.to * bend, tg)
      src = o
      head = o
    }
    const g = c.createGain()
    const atk = Math.min((n.atk ?? 4) / 1000, (n.ms / 1000) * 0.6)
    const peak = (n.gain ?? 0.05) * volume
    g.gain.setValueAtTime(0.0001, t0)
    if (n.lin) g.gain.linearRampToValueAtTime(peak, t0 + atk)
    else g.gain.exponentialRampToValueAtTime(peak, t0 + atk)
    g.gain.exponentialRampToValueAtTime(0.0001, t1)
    let tail = head
    if (n.cut) {
      const f = c.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = n.cut
      head.connect(f)
      tail = f
    }
    tail.connect(g).connect(c.destination)
    if (n.noise) src.start(t0, Math.random() * 1.5)
    else src.start(t0)
    src.stop(t1 + 0.02)
  }
}

export function playExpenseSound(name, opts = {}) {
  if (!soundOn || typeof window === 'undefined') return
  const notes = SOUNDS[name]
  if (!notes) return
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext
    if (!AudioCtor) return
    ctx ??= new AudioCtor()
    if (ctx.state === 'suspended') void ctx.resume()
    schedule(ctx, notes, ctx.currentTime + 0.005, opts.volume ?? 1, opts.pitch ?? 1)
  } catch {
    // 音效失败不能影响业务
  }
}


/* Bencho frame-based spring（tune 0..100），用于搜索展开 / 下拉回弹 */
export function animateTune(from, to, tune, onUpdate, onDone) {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    onUpdate(to)
    onDone?.()
    return () => {}
  }
  let cur = from
  let vel = 0
  let raf = 0
  let prev = 0
  let cancelled = false
  const k = 0.08 + (tune / 100) * 0.16
  const d = 0.62 + (tune / 100) * 0.2
  const tick = t => {
    if (cancelled) return
    const dt = prev ? Math.min(2.5, Math.max(0, (t - prev) / 16.67)) : 1
    prev = t
    vel += (to - cur) * k * dt
    vel *= Math.pow(d, dt)
    cur += vel * dt
    if (Math.abs(to - cur) < 0.02 && Math.abs(vel) < 0.02) {
      onUpdate(to)
      raf = 0
      onDone?.()
      return
    }
    onUpdate(cur)
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return () => { cancelled = true; if (raf) cancelAnimationFrame(raf) }
}

/* 通用物理 spring（Stacked bars 的 ring / tooltip 跟随） */
export function createSpringValue(initial, cfg, onUpdate) {
  const stiffness = cfg.stiffness ?? 380
  const damping = cfg.damping ?? 34
  const mass = cfg.mass ?? 1
  let value = initial
  let velocity = 0
  let target = initial
  let raf = 0
  let last = 0
  const step = ts => {
    if (!last) last = ts
    const elapsed = Math.min(64, ts - last) / 1000
    last = ts
    const steps = Math.max(1, Math.ceil(elapsed / (1 / 120)))
    const h = elapsed / steps
    for (let i = 0; i < steps; i++) {
      const a = (-stiffness * (value - target) - damping * velocity) / mass
      velocity += a * h
      value += velocity * h
    }
    if (Math.abs(value - target) < 0.08 && Math.abs(velocity) < 0.8) {
      value = target; velocity = 0; raf = 0; onUpdate(value, true); return
    }
    onUpdate(value, false)
    raf = requestAnimationFrame(step)
  }
  return {
    current: () => value,
    set(to, instant = false) {
      target = to
      if (instant || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)) {
        value = to; velocity = 0
        if (raf) { cancelAnimationFrame(raf); raf = 0 }
        onUpdate(value, true)
        return
      }
      if (!raf) { last = 0; raf = requestAnimationFrame(step) }
    }
  }
}
