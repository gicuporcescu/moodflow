import { describe, expect, it } from 'vitest'
import { assembleScript, estimateSeconds, type GenDuration } from '../assemble'
import { bell, foldLoop } from '../ambience'
import type { MoodId } from '../phrases'
import { encodeWavBuffer, normalize } from '../wav'
import { trimSilence } from '../narration'
import type { GuidanceLevel } from '@/lib/types'

const moodIds: MoodId[] = ['mood-calm', 'mood-anxious', 'mood-tired', 'mood-energized', 'mood-focused', 'mood-restless']
const durations: GenDuration[] = [5, 10, 15]

describe('assembleScript', () => {
  it('has no narration for guidance none', () => {
    expect(assembleScript({ moodId: 'mood-calm', duration: 10, guidance: 'none', seed: 1 }).segments).toEqual([])
  })

  for (const moodId of moodIds)
    for (const duration of durations)
      for (const guidance of ['light', 'full'] as GuidanceLevel[])
        it(`fits ${moodId} ${duration} min ${guidance}`, () => {
          const s = assembleScript({ moodId, duration, guidance, seed: 3 })
          expect(s.totalSeconds).toBe(duration * 60)
          expect(s.segments.length).toBeGreaterThan(3)
          let prevEnd = 0
          for (const seg of s.segments) {
            expect(seg.start).toBeGreaterThanOrEqual(prevEnd - 0.2)
            prevEnd = seg.start + seg.estSeconds
          }
          // Ends with the closing line before the tail of ambience.
          expect(prevEnd).toBeLessThanOrEqual(s.totalSeconds - 15)
          expect(s.segments.at(-1)!.phase).toBe('close')
          const speech = s.segments.reduce((a, x) => a + x.estSeconds, 0)
          // Meditation is mostly silence; full guidance still leaves real pauses.
          expect(speech / s.totalSeconds).toBeLessThan(guidance === 'full' ? 0.65 : 0.25)
        })

  it('is deterministic per seed and varies across seeds', () => {
    const a = assembleScript({ moodId: 'mood-anxious', duration: 15, guidance: 'full', seed: 7 })
    const b = assembleScript({ moodId: 'mood-anxious', duration: 15, guidance: 'full', seed: 7 })
    expect(a).toEqual(b)
    const texts = new Set(
      [1, 2, 3, 4, 5].map((seed) => assembleScript({ moodId: 'mood-anxious', duration: 15, guidance: 'full', seed }).segments.map((x) => x.text).join('|')),
    )
    expect(texts.size).toBeGreaterThan(1)
  })

  it('estimates speech length from word count', () => {
    expect(estimateSeconds('one two three four')).toBeCloseTo(2, 0)
  })
})

describe('audio helpers', () => {
  it('encodes a valid WAV header', () => {
    const raw = encodeWavBuffer([new Float32Array(100), new Float32Array(100)], 44100)
    const buf = new DataView(raw)
    expect(raw.byteLength).toBe(44 + 400)
    expect(buf.getUint16(22, true)).toBe(2)
    expect(buf.getUint32(24, true)).toBe(44100)
  })

  it('normalizes to a target RMS without clipping', () => {
    const d = new Float32Array(1000).map((_, i) => Math.sin(i / 5) * 0.01)
    normalize([d], -20, -1)
    const rms = Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length)
    expect(20 * Math.log10(rms)).toBeCloseTo(-20, 0)
  })

  it('folds a render into a seamless loop', () => {
    const data = new Float32Array(150).map((_, i) => i)
    const loop = foldLoop(data, 100, 50)
    // The loop's first sample continues straight on from its last one.
    expect(loop[0]).toBeCloseTo(100)
    expect(loop[99]).toBe(99)
  })

  it('makes a decaying bell', () => {
    const b = bell(8000, 220, 9)
    const peak = (a: Float32Array) => a.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
    expect(peak(b.slice(0, 4000))).toBeGreaterThan(peak(b.slice(68000)) * 3)
    expect(peak(b)).toBeLessThan(1)
  })

  it('trims silence around a clip', () => {
    const clip = new Float32Array(1000)
    clip.fill(0.5, 400, 600)
    const t = trimSilence(clip, 1000)
    expect(Math.abs(t.length - 300)).toBeLessThanOrEqual(1)
  })
})
