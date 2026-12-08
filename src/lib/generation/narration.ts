import type { Script } from './assemble'
import { bell } from './ambience'
import type { TtsEngine } from './tts'
import { normalize } from './wav'

export interface PlacedSegment {
  phase: string
  text: string
  start: number
  end: number
}

export interface NarrationResult {
  audio: Float32Array
  sampleRate: number
  timeline: PlacedSegment[]
}

export interface NarrationOptions {
  voice: string
  speed: number
  /** Soften the synthetic edge with a gentle low-pass and a little room reverb. */
  warmth: boolean
  onProgress?: (done: number, total: number, text: string) => void
  signal?: AbortSignal
}

const MIN_PAUSE = 1.2

/**
 * Render the narration track: each line is synthesized on its own and placed
 * at its planned time, so pauses are exact silence. A bell marks the start
 * and the end of the session.
 */
export async function renderNarration(script: Script, engine: TtsEngine, opts: NarrationOptions): Promise<NarrationResult> {
  const sr = engine.sampleRate
  const out = new Float32Array(Math.ceil(script.totalSeconds * sr))
  const timeline: PlacedSegment[] = []

  const b = bell(sr)
  mixInto(out, b, Math.round(0.5 * sr), 0.5)

  let prevEnd = 0
  const total = script.segments.length
  for (let i = 0; i < total; i++) {
    if (opts.signal?.aborted) throw new DOMException('Cancelled', 'AbortError')
    const seg = script.segments[i]
    opts.onProgress?.(i, total, seg.text)
    let clip = await engine.synth(seg.text, { voice: opts.voice, speed: opts.speed })
    clip = trimSilence(clip, sr)
    if (opts.warmth) clip = await warm(clip, sr)
    normalize([clip], -20, -2)
    fadeEdges(clip, sr)
    const start = Math.max(seg.start, prevEnd + MIN_PAUSE)
    const startSample = Math.round(start * sr)
    if (startSample + clip.length > out.length) break // never run past the session
    mixInto(out, clip, startSample, 1)
    prevEnd = start + clip.length / sr
    timeline.push({ phase: seg.phase, text: seg.text, start: round(start), end: round(prevEnd) })
  }
  opts.onProgress?.(total, total, '')

  const endBell = Math.round((script.totalSeconds - 14) * sr)
  if (endBell > prevEnd * sr) mixInto(out, b, endBell, 0.5)
  return { audio: out, sampleRate: sr, timeline }
}

const round = (n: number) => Math.round(n * 100) / 100

function mixInto(dst: Float32Array, src: Float32Array, at: number, gain: number) {
  const n = Math.min(src.length, dst.length - at)
  for (let i = 0; i < n; i++) dst[at + i] += src[i] * gain
}

/** Trim leading and trailing near-silence the model adds around a line. */
export function trimSilence(clip: Float32Array, sr: number, threshold = 0.005): Float32Array {
  let a = 0
  let b = clip.length - 1
  while (a < b && Math.abs(clip[a]) < threshold) a++
  while (b > a && Math.abs(clip[b]) < threshold) b--
  const pad = Math.round(0.05 * sr)
  return clip.slice(Math.max(0, a - pad), Math.min(clip.length, b + pad))
}

function fadeEdges(clip: Float32Array, sr: number) {
  const f = Math.min(Math.round(0.02 * sr), Math.floor(clip.length / 2))
  for (let i = 0; i < f; i++) {
    clip[i] *= i / f
    clip[clip.length - 1 - i] *= i / f
  }
}

async function warm(clip: Float32Array, sr: number): Promise<Float32Array> {
  const tail = Math.round(1.2 * sr)
  const ctx = new OfflineAudioContext(1, clip.length + tail, sr)
  const buf = ctx.createBuffer(1, clip.length, sr)
  buf.copyToChannel(clip as Float32Array<ArrayBuffer>, 0)
  const src = ctx.createBufferSource()
  src.buffer = buf
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 8500
  lp.Q.value = 0.5
  const dry = ctx.createGain()
  dry.gain.value = 1
  const wet = ctx.createGain()
  wet.gain.value = 0.12
  const verb = ctx.createConvolver()
  verb.buffer = roomImpulse(ctx, 1.4)
  src.connect(lp)
  lp.connect(dry).connect(ctx.destination)
  lp.connect(verb).connect(wet).connect(ctx.destination)
  src.start()
  const r = await ctx.startRendering()
  return trimSilence(r.getChannelData(0), sr, 0.002)
}

function roomImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds)
  const ir = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = ir.getChannelData(0)
  let seed = 7
  for (let i = 0; i < len; i++) {
    seed = (seed * 16807) % 2147483647
    d[i] = ((seed / 2147483647) * 2 - 1) * Math.pow(1 - i / len, 3)
  }
  return ir
}
