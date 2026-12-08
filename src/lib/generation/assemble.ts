import type { GuidanceLevel } from '@/lib/types'
import {
  arrival,
  arrivalByMood,
  breath,
  closeByMood,
  core,
  lightCues,
  returnLines,
  type MoodId,
  type Phase,
} from './phrases'

export type GenDuration = 5 | 10 | 15

export interface SessionConfig {
  moodId: MoodId
  duration: GenDuration
  guidance: GuidanceLevel
  seed: number
}

export interface Segment {
  phase: Phase
  text: string
  /** Planned start time in seconds from the beginning of the session. */
  start: number
  /** Estimated spoken length in seconds. */
  estSeconds: number
}

export interface Script {
  config: SessionConfig
  totalSeconds: number
  segments: Segment[]
}

/** Calm meditation pace at TTS speed ~0.85 is about 120 words per minute. */
export const WORDS_PER_SECOND = 2
const LEAD_IN = 4 // seconds of ambience before the first word
const TAIL = 20 // seconds of ambience after the last word
const MIN_GAP = 3

export function estimateSeconds(text: string): number {
  const words = text.trim().split(/\s+/).length
  const commas = (text.match(/[,.]/g) ?? []).length
  return words / WORDS_PER_SECOND + commas * 0.3
}

/** Small deterministic PRNG (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Lay lines out evenly inside [t0, t1], with equal pauses after each line. */
function layout(phase: Phase, lines: string[], t0: number, t1: number): Segment[] {
  const est = lines.map(estimateSeconds)
  const speech = est.reduce((s, d) => s + d, 0)
  const gap = Math.max(MIN_GAP, (t1 - t0 - speech) / Math.max(lines.length, 1))
  const out: Segment[] = []
  let t = t0
  lines.forEach((text, i) => {
    out.push({ phase, text, start: round(t), estSeconds: round(est[i]) })
    t += est[i] + gap
  })
  return out
}

/** Pick lines in order until the speech would fill `share` of the window. */
function fill(lines: string[], seconds: number, share: number): string[] {
  const out: string[] = []
  let used = 0
  for (const l of lines) {
    const d = estimateSeconds(l) + MIN_GAP
    if (out.length > 0 && used + d > seconds * share) break
    out.push(l)
    used += d
  }
  return out
}

const round = (n: number) => Math.round(n * 10) / 10

export function assembleScript(config: SessionConfig): Script {
  const totalSeconds = config.duration * 60
  const rand = rng(config.seed)
  const mood = config.moodId
  const end = totalSeconds - TAIL
  const segments: Segment[] = []

  if (config.guidance === 'none') {
    return { config, totalSeconds, segments }
  }

  const close = closeByMood[mood]
  const closeStart = end - estimateSeconds(close[0]) - 2

  if (config.guidance === 'light') {
    const opening = [arrival[0], arrivalByMood[mood][0], breath[0], breath[1], breath[4]]
    const openEnd = LEAD_IN + 45
    segments.push(...layout('arrival', opening, LEAD_IN, openEnd))
    // One cue roughly every 90 seconds between the opening and the close.
    const span = closeStart - openEnd
    const count = Math.max(1, Math.floor(span / 90))
    const cues = shuffle(lightCues[mood], rand)
    for (let i = 0; i < count; i++) {
      const text = cues[i % cues.length]
      const start = openEnd + ((i + 1) * span) / (count + 1) - estimateSeconds(text) / 2
      segments.push({ phase: 'core', text, start: round(start), estSeconds: round(estimateSeconds(text)) })
    }
    segments.push(...layout('close', close, closeStart, end))
    return { config, totalSeconds, segments }
  }

  // Full guidance: phase windows as shares of the session.
  const usable = closeStart - LEAD_IN
  const w = { arrival: 0.12, breath: 0.18, core: 0.58, return: 0.12 }
  let t = LEAD_IN
  const windows = Object.entries(w).map(([phase, share]) => {
    const t0 = t
    t += usable * share
    return { phase: phase as Phase, t0, t1: t }
  })

  // Speech density: share of each window filled with words. Shorter sessions
  // talk a little more; longer ones leave more silence.
  const density = config.duration === 5 ? 0.75 : config.duration === 10 ? 0.6 : 0.5

  for (const { phase, t0, t1 } of windows) {
    let pool: string[]
    if (phase === 'arrival') pool = [arrival[0], arrivalByMood[mood][0], ...arrival.slice(1)]
    else if (phase === 'breath') pool = breath
    else if (phase === 'core') pool = shuffleKeepingOrder(core[mood], rand)
    else pool = returnLines
    const lines = fill(pool, t1 - t0, phase === 'core' ? density : 0.85)
    segments.push(...layout(phase, lines, t0, t1))
  }
  segments.push(...layout('close', close, closeStart, end))
  return { config, totalSeconds, segments }
}

/**
 * Core lines for some moods follow a body order (head to feet). Keep that
 * order, but drop a random subset so repeat sessions differ.
 */
function shuffleKeepingOrder(lines: string[], rand: () => number): string[] {
  const keep = lines.filter(() => rand() > 0.15)
  return keep.length >= 4 ? keep : lines
}
