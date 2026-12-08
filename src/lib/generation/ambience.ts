import { rng } from './assemble'
import type { MoodId } from './phrases'
import { normalize } from './wav'

/**
 * Procedural ambience rendered with the Web Audio API (OfflineAudioContext),
 * so it runs in any modern browser with no model download.
 */

export type Nature = 'rain' | 'ocean' | 'wind' | 'brown' | 'none'

export interface AmbienceProfile {
  label: string
  /** Pad chord, in Hz. */
  chord: number[]
  /** Low-pass cutoff for the pad, in Hz. Lower is darker. */
  cutoff: number
  /** Speed of the slow "breathing" movement, in Hz. */
  motion: number
  padLevel: number
  nature: Nature
  natureLevel: number
}

const n = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

export const profiles: Record<MoodId, AmbienceProfile> = {
  'mood-calm': { label: 'Warm pad and ocean swells', chord: [38, 45, 50, 54, 57, 61].map(n), cutoff: 1100, motion: 0.05, padLevel: 1, nature: 'ocean', natureLevel: 0.8 },
  'mood-anxious': { label: 'Low, slow pad under steady rain', chord: [33, 40, 47, 48, 52].map(n), cutoff: 650, motion: 0.03, padLevel: 0.8, nature: 'rain', natureLevel: 1 },
  'mood-tired': { label: 'Dark drone and soft ocean', chord: [29, 36, 41, 45, 48].map(n), cutoff: 520, motion: 0.025, padLevel: 0.9, nature: 'ocean', natureLevel: 0.6 },
  'mood-energized': { label: 'Bright, open pad with a light breeze', chord: [48, 55, 62, 64, 67, 71].map(n), cutoff: 2200, motion: 0.08, padLevel: 1, nature: 'wind', natureLevel: 0.5 },
  'mood-focused': { label: 'Minimal drone and brown noise', chord: [43, 50, 55].map(n), cutoff: 700, motion: 0.02, padLevel: 0.7, nature: 'brown', natureLevel: 0.9 },
  'mood-restless': { label: 'Grounding pad with gentle rain', chord: [28, 35, 43, 50, 54].map(n), cutoff: 800, motion: 0.04, padLevel: 0.9, nature: 'rain', natureLevel: 0.7 },
}

export interface AmbienceOptions {
  seconds: number
  sampleRate?: number
  /** Render a seamless loop (crossfaded seam) instead of a one-shot track. */
  loop?: boolean
  seed?: number
}

const LOOP_XFADE = 8

export async function renderAmbience(moodId: MoodId, opts: AmbienceOptions): Promise<Float32Array[]> {
  const p = profiles[moodId]
  const sr = opts.sampleRate ?? 44100
  const loop = opts.loop ?? false
  const total = opts.seconds + (loop ? LOOP_XFADE : 0)
  const rand = rng(opts.seed ?? 1)
  const ctx = new OfflineAudioContext(2, Math.ceil(total * sr), sr)

  const master = ctx.createGain()
  master.gain.value = 0.5
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -18
  comp.ratio.value = 2
  master.connect(comp).connect(ctx.destination)

  addPad(ctx, master, p, rand)
  addNature(ctx, master, p, total, rand)

  if (!loop) {
    master.gain.setValueAtTime(0, 0)
    master.gain.linearRampToValueAtTime(0.5, 5)
    master.gain.setValueAtTime(0.5, total - 10)
    master.gain.linearRampToValueAtTime(0, total)
  }

  const rendered = await ctx.startRendering()
  let channels: Float32Array[] = [rendered.getChannelData(0), rendered.getChannelData(1)]
  if (loop) channels = channels.map((c) => foldLoop(c, Math.round(opts.seconds * sr), Math.round(LOOP_XFADE * sr)))
  normalize(channels, -26, -3)
  return channels
}

/**
 * Make a seamless loop of `len` samples from a render of `len + xf` samples:
 * the first `xf` samples crossfade (equal power) from the overrun tail into
 * the head, so the end of the loop flows straight into its start.
 */
export function foldLoop(data: Float32Array, len: number, xf: number): Float32Array {
  const out = data.slice(0, len)
  for (let i = 0; i < xf; i++) {
    const x = i / xf
    out[i] = data[i] * Math.sin((x * Math.PI) / 2) + data[len + i] * Math.cos((x * Math.PI) / 2)
  }
  return out
}

function addPad(ctx: BaseAudioContext, out: AudioNode, p: AmbienceProfile, rand: () => number) {
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = p.cutoff
  filter.Q.value = 0.5
  // Slow filter sweep so the pad breathes.
  const sweep = ctx.createOscillator()
  sweep.frequency.value = p.motion * 0.5
  const sweepDepth = ctx.createGain()
  sweepDepth.gain.value = p.cutoff * 0.35
  sweep.connect(sweepDepth).connect(filter.frequency)
  sweep.start()

  const pad = ctx.createGain()
  pad.gain.value = (0.18 * p.padLevel) / Math.sqrt(p.chord.length)
  filter.connect(pad).connect(out)

  p.chord.forEach((freq, i) => {
    for (const [type, cents] of [['sine', -5], ['triangle', 6]] as const) {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.value = freq
      osc.detune.value = cents + (rand() - 0.5) * 4
      const g = ctx.createGain()
      g.gain.value = type === 'sine' ? 0.6 : 0.25
      // Each voice swells at its own slow rate.
      const lfo = ctx.createOscillator()
      lfo.frequency.value = p.motion * (0.6 + rand() * 0.8)
      const depth = ctx.createGain()
      depth.gain.value = g.gain.value * 0.5
      lfo.connect(depth).connect(g.gain)
      const pan = ctx.createStereoPanner()
      pan.pan.value = ((i / Math.max(1, p.chord.length - 1)) * 2 - 1) * 0.6
      osc.connect(g).connect(pan).connect(filter)
      osc.start(rand() * 0.05)
      lfo.start(rand() * 3)
    }
  })
}

function noiseBuffer(ctx: BaseAudioContext, kind: 'white' | 'brown', seconds: number, rand: () => number) {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c)
    let b = 0
    for (let i = 0; i < len; i++) {
      const w = rand() * 2 - 1
      if (kind === 'white') d[i] = w
      else {
        b = (b + 0.02 * w) / 1.02
        d[i] = b * 3.5
      }
    }
  }
  return buf
}

/** Short decaying noise bursts at random times, pitch and pan: rain drops. */
function dropsBuffer(ctx: BaseAudioContext, seconds: number, rand: () => number) {
  const sr = ctx.sampleRate
  const len = Math.floor(sr * seconds)
  const buf = ctx.createBuffer(2, len, sr)
  const l = buf.getChannelData(0)
  const r = buf.getChannelData(1)
  for (let t = 0.05; t < seconds - 0.05; t += 0.05 + rand() * 0.25) {
    const at = Math.floor(t * sr)
    const dropLen = Math.floor(sr * (0.01 + rand() * 0.03))
    const gain = 0.02 + rand() * 0.06
    const pan = rand()
    for (let i = 0; i < dropLen && at + i < len; i++) {
      const x = (rand() * 2 - 1) * Math.exp(-i / (dropLen / 6)) * gain
      l[at + i] += x * Math.cos((pan * Math.PI) / 2)
      r[at + i] += x * Math.sin((pan * Math.PI) / 2)
    }
  }
  return buf
}

function loopNoise(ctx: BaseAudioContext, buf: AudioBuffer) {
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  src.start()
  return src
}

function addNature(ctx: BaseAudioContext, out: AudioNode, p: AmbienceProfile, total: number, rand: () => number) {
  if (p.nature === 'none') return
  const level = ctx.createGain()
  level.gain.value = p.natureLevel
  level.connect(out)
  const white = noiseBuffer(ctx, 'white', 7.3, rand)
  const brown = noiseBuffer(ctx, 'brown', 9.1, rand)

  if (p.nature === 'brown') {
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 500
    const g = ctx.createGain()
    g.gain.value = 0.35
    loopNoise(ctx, brown).connect(lp).connect(g).connect(level)
  }

  if (p.nature === 'rain') {
    // Steady hiss of rain.
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 2500
    bp.Q.value = 0.35
    const hiss = ctx.createGain()
    hiss.gain.value = 0.11
    loopNoise(ctx, white).connect(bp).connect(hiss).connect(level)
    // Low rumble.
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 350
    const rumble = ctx.createGain()
    rumble.gain.value = 0.18
    loopNoise(ctx, brown).connect(lp).connect(rumble).connect(level)
    // Individual drops, pre-rendered into one looping buffer (cheap to render).
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 1800
    loopNoise(ctx, dropsBuffer(ctx, 11.7, rand)).connect(hp).connect(level)
  }

  if (p.nature === 'ocean') {
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 650
    const body = ctx.createGain()
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2200
    const foam = ctx.createGain()
    loopNoise(ctx, brown).connect(lp).connect(body).connect(level)
    loopNoise(ctx, white).connect(hp).connect(foam).connect(level)
    body.gain.setValueAtTime(0.08, 0)
    foam.gain.setValueAtTime(0.004, 0)
    for (let t = 0; t < total; ) {
      const period = 7 + rand() * 5
      const peak = 0.3 + rand() * 0.2
      body.gain.linearRampToValueAtTime(peak, t + period * 0.45)
      body.gain.linearRampToValueAtTime(0.08, t + period)
      foam.gain.linearRampToValueAtTime(0.03 * (peak / 0.4), t + period * 0.5)
      foam.gain.linearRampToValueAtTime(0.004, t + period)
      t += period
    }
  }

  if (p.nature === 'wind') {
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.8
    const g = ctx.createGain()
    loopNoise(ctx, white).connect(bp).connect(g).connect(level)
    bp.frequency.setValueAtTime(500, 0)
    g.gain.setValueAtTime(0.1, 0)
    for (let t = 0; t < total; t += 3 + rand() * 3) {
      bp.frequency.setTargetAtTime(300 + rand() * 700, t, 1.5)
      g.gain.setTargetAtTime(0.06 + rand() * 0.14, t, 1.5)
    }
  }
}

/**
 * A soft singing-bowl strike made from inharmonic partials, computed directly
 * (no audio context needed).
 */
export function bell(sampleRate: number, freq = 220, seconds = 9): Float32Array {
  const partials: [number, number, number][] = [
    [1, 1, 6],
    [2.71, 0.45, 4],
    [5.15, 0.2, 2.5],
    [8.4, 0.08, 1.5],
  ]
  const len = Math.floor(sampleRate * seconds)
  const out = new Float32Array(len)
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate
    const attack = Math.min(1, t / 0.008)
    let s = 0
    for (const [ratio, amp, decay] of partials) {
      // Slight beating between two close partials gives the bowl its shimmer.
      s += amp * Math.exp(-t / decay) * (Math.sin(2 * Math.PI * freq * ratio * t) + 0.3 * Math.sin(2 * Math.PI * freq * ratio * 1.003 * t))
    }
    out[i] = s * attack * 0.25
  }
  return out
}
