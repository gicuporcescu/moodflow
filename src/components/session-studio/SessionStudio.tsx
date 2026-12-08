'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Loader2, Pause, Play, Shuffle, Sparkles } from 'lucide-react'
import { moods } from '@/lib/masterdata'
import type { GuidanceLevel } from '@/lib/types'
import { assembleScript, type GenDuration } from '@/lib/generation/assemble'
import { profiles, renderAmbience } from '@/lib/generation/ambience'
import { renderNarration, type PlacedSegment } from '@/lib/generation/narration'
import type { MoodId } from '@/lib/generation/phrases'
import { hasWebGPU, kokoroVoices, loadKokoro, type Device, type TtsEngine } from '@/lib/generation/tts'
import { encodeWav } from '@/lib/generation/wav'

const durations: GenDuration[] = [5, 10, 15]
const guidances: GuidanceLevel[] = ['none', 'light', 'full']

interface Track {
  /** The settings this track was generated from. */
  key: string
  url: string
  name: string
  seconds: number
}

type Status = { kind: 'idle' } | { kind: 'busy'; label: string; pct?: number } | { kind: 'error'; message: string }

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const mb = (b: number) => `${(b / 1e6).toFixed(0)} MB`

export function SessionStudio() {
  const [moodId, setMoodId] = useState<MoodId>('mood-calm')
  const [duration, setDuration] = useState<GenDuration>(10)
  const [guidance, setGuidance] = useState<GuidanceLevel>('full')
  const [seed, setSeed] = useState(1)
  const [voice, setVoice] = useState('af_heart')
  const [speed, setSpeed] = useState(0.85)
  const [warmth, setWarmth] = useState(true)
  const [loopBed, setLoopBed] = useState(true)
  const [device, setDevice] = useState<Device | 'auto'>('auto')

  const [engine, setEngine] = useState<TtsEngine | null>(null)
  const [modelStatus, setModelStatus] = useState<Status>({ kind: 'idle' })
  const [voiceStatus, setVoiceStatus] = useState<Status>({ kind: 'idle' })
  const [bedStatus, setBedStatus] = useState<Status>({ kind: 'idle' })
  const [narrationTrack, setNarrationTrack] = useState<Track | null>(null)
  const [bedTrack, setBedTrack] = useState<Track | null>(null)
  const [timelineFor, setTimelineFor] = useState<{ key: string; timeline: PlacedSegment[] } | null>(null)

  const [playing, setPlaying] = useState(false)
  const [voiceVol, setVoiceVol] = useState(1)
  const [bedVol, setBedVol] = useState(0.6)
  const voiceEl = useRef<HTMLAudioElement>(null)
  const bedEl = useRef<HTMLAudioElement>(null)

  const script = useMemo(() => assembleScript({ moodId, duration, guidance, seed }), [moodId, duration, guidance, seed])
  const slug = `${moodId.replace('mood-', '')}-${duration}min-${guidance}-s${seed}`
  const profile = profiles[moodId]

  // Tracks only show while the settings they were made from are selected.
  const narrationKey = `${slug}|${voice}|${speed}|${warmth}`
  const bedKey = `${moodId}|${duration}|${seed}|${loopBed}`
  const narration = narrationTrack?.key === narrationKey ? narrationTrack : null
  const bed = bedTrack?.key === bedKey ? bedTrack : null
  const timeline = timelineFor?.key === narrationKey ? timelineFor.timeline : null

  useEffect(() => {
    if (voiceEl.current) voiceEl.current.volume = voiceVol
    if (bedEl.current) bedEl.current.volume = bedVol
  }, [voiceVol, bedVol, narration, bed])

  async function ensureEngine(): Promise<TtsEngine> {
    if (engine) return engine
    const dev: Device = device === 'auto' ? (hasWebGPU() ? 'webgpu' : 'wasm') : device
    const loaded: Record<string, { loaded: number; total: number }> = {}
    setModelStatus({ kind: 'busy', label: 'Downloading voice model' })
    try {
      const e = await loadKokoro(dev, (p) => {
        if (p.file && p.total) {
          loaded[p.file] = { loaded: p.loaded ?? 0, total: p.total }
          const sum = Object.values(loaded).reduce((a, f) => [a[0] + f.loaded, a[1] + f.total], [0, 0])
          setModelStatus({ kind: 'busy', label: `Downloading voice model, ${mb(sum[0])} of ${mb(sum[1])}`, pct: sum[0] / sum[1] })
        }
      })
      setEngine(e)
      setModelStatus({ kind: 'idle' })
      return e
    } catch (err) {
      setModelStatus({ kind: 'error', message: `Could not load the voice model: ${(err as Error).message}` })
      throw err
    }
  }

  async function generateNarration() {
    try {
      const e = await ensureEngine()
      setVoiceStatus({ kind: 'busy', label: 'Starting', pct: 0 })
      const res = await renderNarration(script, e, {
        voice,
        speed,
        warmth,
        onProgress: (done, total, text) =>
          setVoiceStatus({ kind: 'busy', label: total ? `Line ${Math.min(done + 1, total)} of ${total}: ${text}` : 'Mixing', pct: total ? done / total : 1 }),
      })
      const blob = encodeWav([res.audio], res.sampleRate)
      if (narrationTrack) URL.revokeObjectURL(narrationTrack.url)
      setNarrationTrack({ key: narrationKey, url: URL.createObjectURL(blob), name: `narration-${slug}-${voice}.wav`, seconds: script.totalSeconds })
      setTimelineFor({ key: narrationKey, timeline: res.timeline })
      setVoiceStatus({ kind: 'idle' })
    } catch (err) {
      setVoiceStatus({ kind: 'error', message: (err as Error).message })
    }
  }

  async function generateBed() {
    try {
      setBedStatus({ kind: 'busy', label: 'Rendering ambience' })
      // Let the status paint before the render blocks the audio thread.
      await new Promise((r) => setTimeout(r, 30))
      const seconds = loopBed ? 180 : script.totalSeconds
      const ch = await renderAmbience(moodId, { seconds, loop: loopBed, seed, sampleRate: 44100 })
      const blob = encodeWav(ch, 44100)
      if (bedTrack) URL.revokeObjectURL(bedTrack.url)
      setBedTrack({ key: bedKey, url: URL.createObjectURL(blob), name: `ambience-${moodId.replace('mood-', '')}-${loopBed ? 'loop' : `${duration}min`}-s${seed}.wav`, seconds })
      setBedStatus({ kind: 'idle' })
    } catch (err) {
      setBedStatus({ kind: 'error', message: (err as Error).message })
    }
  }

  function togglePreview() {
    const v = voiceEl.current
    const b = bedEl.current
    if (playing) {
      v?.pause()
      b?.pause()
      setPlaying(false)
      return
    }
    if (b) b.loop = loopBed
    Promise.all([v?.play(), b?.play()]).then(() => setPlaying(true)).catch(() => setPlaying(false))
  }

  function downloadScript() {
    const data = { id: slug, moodId, duration, guidance, seed, voice, speed, timeline: timeline ?? script.segments }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `script-${slug}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const spoken = script.segments.reduce((s, x) => s + x.estSeconds, 0)
  const busy = voiceStatus.kind === 'busy' || bedStatus.kind === 'busy' || modelStatus.kind === 'busy'

  return (
    <main className="min-h-screen bg-slate-950 text-slate-200">
      <div className="mx-auto max-w-6xl px-5 py-8 sm:py-12">
        <header className="mb-8">
          <h1 className="text-3xl font-light text-white tracking-tight">Session studio</h1>
          <p className="mt-2 max-w-2xl text-slate-400">
            Generate the two tracks for a session, narration and ambience, right in this browser. The voice model downloads once and runs locally.
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
          {/* Configuration */}
          <section className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <Field label="Mood">
              <div className="grid grid-cols-3 gap-2">
                {moods.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMoodId(m.id as MoodId)}
                    className={`rounded-xl border px-2 py-2.5 text-sm transition-colors ${moodId === m.id ? 'border-teal-400 bg-teal-500/15 text-white' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`}
                  >
                    <span className="mr-1">{m.icon}</span>
                    {m.label}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Duration">
              <Segmented options={durations.map((d) => ({ value: d, label: `${d} min` }))} value={duration} onChange={setDuration} />
            </Field>

            <Field label="Guidance">
              <Segmented options={guidances.map((g) => ({ value: g, label: g[0].toUpperCase() + g.slice(1) }))} value={guidance} onChange={setGuidance} />
            </Field>

            <Field label="Variation">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={seed}
                  onChange={(e) => setSeed(Math.max(1, Number(e.target.value) || 1))}
                  className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base"
                />
                <button onClick={() => setSeed(1 + Math.floor(Math.random() * 9999))} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-sm hover:border-slate-500">
                  <Shuffle className="h-4 w-4" /> New variation
                </button>
              </div>
            </Field>

            <hr className="border-slate-800" />

            <Field label="Voice">
              <select value={voice} onChange={(e) => setVoice(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base">
                {kokoroVoices.map((v) => (
                  <option key={v.id} value={v.id}>{v.label}</option>
                ))}
              </select>
            </Field>

            <Field label={`Speaking speed ${speed.toFixed(2)}`}>
              <input type="range" min={0.7} max={1.05} step={0.05} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-full accent-teal-500" />
            </Field>

            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={warmth} onChange={(e) => setWarmth(e.target.checked)} className="accent-teal-500" />
              Warm the voice (soft low-pass and a little room reverb)
            </label>

            <Field label="Runs on">
              <Segmented
                options={[
                  { value: 'auto' as const, label: 'Auto' },
                  { value: 'webgpu' as const, label: 'GPU' },
                  { value: 'wasm' as const, label: 'CPU' },
                ]}
                value={device}
                onChange={(d) => {
                  setDevice(d)
                  setEngine(null)
                }}
              />
            </Field>

            <hr className="border-slate-800" />

            <Field label="Ambience">
              <p className="mb-2 text-sm text-slate-400">{profile.label}</p>
              <Segmented
                options={[
                  { value: true, label: '3 min loop' },
                  { value: false, label: 'Full length' },
                ]}
                value={loopBed}
                onChange={setLoopBed}
              />
            </Field>
          </section>

          {/* Output */}
          <section className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <TrackCard
                title="Narration"
                detail={guidance === 'none' ? 'Bells only, no voice' : `${script.segments.length} lines, about ${fmt(spoken)} of speech`}
                status={modelStatus.kind !== 'idle' ? modelStatus : voiceStatus}
                track={narration}
                disabled={busy}
                onGenerate={generateNarration}
                audioRef={voiceEl}
                onPause={() => setPlaying(false)}
                action={engine ? 'Generate narration' : 'Load voice and generate'}
              />
              <TrackCard
                title="Ambience"
                detail={loopBed ? 'Loops in the player, 3:00' : `One-shot, ${fmt(script.totalSeconds)}`}
                status={bedStatus}
                track={bed}
                disabled={busy}
                onGenerate={generateBed}
                audioRef={bedEl}
                onPause={() => setPlaying(false)}
                action="Generate ambience"
              />
            </div>

            <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <button
                onClick={togglePreview}
                disabled={!narration && !bed}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-500 text-white shadow-[0_0_30px_rgba(20,184,166,0.3)] transition hover:bg-teal-400 disabled:opacity-30"
                aria-label={playing ? 'Pause preview' : 'Play preview'}
              >
                {playing ? <Pause className="h-6 w-6" fill="currentColor" strokeWidth={0} /> : <Play className="ml-0.5 h-6 w-6" fill="currentColor" strokeWidth={0} />}
              </button>
              <div className="min-w-[180px] flex-1 space-y-2">
                <p className="text-sm text-slate-300">Preview the mix</p>
                <Slider label="Voice" value={voiceVol} onChange={setVoiceVol} />
                <Slider label="Ambience" value={bedVol} onChange={setBedVol} />
              </div>
              <button onClick={downloadScript} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-sm hover:border-slate-500">
                <Download className="h-4 w-4" /> Script JSON
              </button>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 className="text-lg text-white">Script</h2>
                <p className="text-sm text-slate-400">{timeline ? 'Timed from the generated audio' : 'Planned timing'}</p>
              </div>
              {script.segments.length === 0 ? (
                <p className="text-slate-400">No narration. A bell opens and closes the session over the ambience.</p>
              ) : (
                <ol className="space-y-1.5">
                  {(timeline ?? script.segments).map((s, i) => (
                    <li key={i} className="grid grid-cols-[3.5rem_5.5rem_minmax(0,1fr)] gap-2 text-sm">
                      <span className="font-mono text-slate-500">{fmt(s.start)}</span>
                      <span className="text-teal-400/80">{s.phase}</span>
                      <span className="text-slate-200">{s.text}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-slate-300">{label}</p>
      {children}
    </div>
  )
}

function Segmented<T extends string | number | boolean>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-xl bg-slate-950 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          onClick={() => onChange(o.value)}
          className={`min-h-10 flex-1 rounded-lg px-3 text-sm transition-colors ${value === o.value ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-3 text-sm text-slate-400">
      <span className="w-20">{label}</span>
      <input type="range" min={0} max={1} step={0.01} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flex-1 accent-teal-500" />
    </label>
  )
}

function TrackCard(props: {
  title: string
  detail: string
  status: Status
  track: Track | null
  disabled: boolean
  action: string
  onGenerate: () => void
  audioRef: React.RefObject<HTMLAudioElement | null>
  onPause: () => void
}) {
  const { title, detail, status, track, disabled, action, onGenerate, audioRef, onPause } = props
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <div>
        <h2 className="text-lg text-white">{title}</h2>
        <p className="text-sm text-slate-400">{detail}</p>
      </div>
      {status.kind === 'busy' && (
        <div className="space-y-1.5">
          <p className="flex items-center gap-2 text-sm text-slate-300">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            <span className="truncate">{status.label}</span>
          </p>
          {status.pct !== undefined && (
            <div className="h-1 overflow-hidden rounded-full bg-slate-800">
              <div className="h-full bg-teal-500/70 transition-all" style={{ width: `${Math.round(status.pct * 100)}%` }} />
            </div>
          )}
        </div>
      )}
      {status.kind === 'error' && <p className="text-sm text-rose-300">{status.message}</p>}
      {/* Kept mounted so the preview can control it. */}
      <audio ref={audioRef} src={track?.url} onPause={onPause} controls={!!track} className={track ? 'w-full' : 'hidden'} />
      <div className="mt-auto flex flex-wrap gap-2">
        <button
          onClick={onGenerate}
          disabled={disabled}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-2 text-sm font-medium text-white hover:bg-teal-400 disabled:opacity-40"
        >
          <Sparkles className="h-4 w-4" /> {track ? 'Regenerate' : action}
        </button>
        {track && (
          <a href={track.url} download={track.name} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-sm hover:border-slate-500">
            <Download className="h-4 w-4" /> WAV
          </a>
        )}
      </div>
    </div>
  )
}
