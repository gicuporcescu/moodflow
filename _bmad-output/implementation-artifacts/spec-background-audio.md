---
title: 'Background ambient audio per mood'
type: 'feature'
created: '2026-05-17'
status: 'revised'
baseline_commit: '0b633c3230a64b697a6922776ad7804d8c63702e'
revisions:
  - date: '2026-05-25'
    summary: 'Swap playback engine from HTMLAudioElement to Web Audio API to fix audible loop gap (see Revision 1 below).'
context:
  - '{project-root}/CLAUDE.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The meditation player has no audio. The volume slider in the bottom bar is decorative — its value never reaches a real output. Sessions feel sterile and the slider is a false affordance.

**Approach:** Ship one looping ambient-pad track per mood (six files, ≤ 3 MB each) as static assets under `public/audio/`. Wire `MeditationPlayer.tsx` to an `<audio>` element whose `src` is selected from the active mood, gated on the existing `isPlaying` state, with smooth fades on play / pause / session-end and a silent fallback if the browser blocks autoplay.

## Boundaries & Constraints

**Always:**
- Audio files served from `/public/audio/` — no CDN, no runtime fetch from external hosts.
- Every shipped file's license must permit embedding without attribution (Pixabay Content License or CC0 only — never CC-BY).
- Mood-to-file mapping lives in `src/libI/masterdata.ts` next to the existing `moods` array; no separate mapping module.
- Volume slider value (`0..1`) is the multiplier on the fade envelope; slider state stays in-memory for the session (no persistence).
- Fades use the `<audio>` element's `.volume` property with a JS ramp (rAF or interval), not the Web Audio API.
- `<audio>` is `loop` so sessions longer than the track keep playing.

**Ask First:**
- Any track with a non-Pixabay / non-CC0 license.
- Any file > 3 MB.
- Adding a soundscape picker UI (this story does not include one).

**Never:**
- No new runtime dependencies (no Howler.js, no use-sound, no @react-hooks/audio).
- Do not honor `session.soundscape` from the `Session` type — per-mood mapping wins.
- Do not modify `QuickStartOverlay.tsx`, `BreathingVisualizer.tsx`, or `CompletionScreen.tsx`.
- Do not fix the pre-existing failing assertions in `MeditationPlayer.test.tsx` for `'body scan'` / `'Rain'` — that's a separate cleanup.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Player mounts with `mood-calm`, `isPlaying=true` | `<MeditationPlayer mood={{id:'mood-calm',...}}>` | `<audio src="/audio/calm.mp3" loop>` mounted; volume ramps 0 → `volume` state (default 0.7) over ~400 ms; loop running | If `play()` rejects (autoplay blocked), catch promise, leave volume at 0; next play-button click re-attempts |
| User pauses | `isPlaying` goes `true → false` | Volume ramps to 0 over ~400 ms, then `.pause()` is called | N/A |
| User resumes after pause | `isPlaying` goes `false → true` | `.play()` then ramp 0 → `volume` over ~400 ms | Same autoplay-rejection handling as mount |
| User drags slider while playing | `volume` state changes mid-ramp | In-flight ramp cancels; new ramp from current `.volume` to new target over ~200 ms | N/A |
| Timer reaches 0 | `isComplete` goes `false → true` | Volume ramps to 0 over ~1500 ms in parallel with `CompletionScreen` mount | N/A |
| Mood lacks `audioFile` (defensive) | `mood.audioFile === undefined` | No `<audio>` rendered; player works in silence | One `console.warn` on mount |
| Component unmounts mid-session | Player closed via X or route change | `.pause()` called; any in-flight ramp interval cleared | N/A |

</frozen-after-approval>

## Code Map

- `src/components/meditation-player/MeditationPlayer.tsx` — owns `isPlaying`, `volume`, `isComplete`; will mount the `<audio>` element, hold its ref, and house the fade logic.
- `src/lib/masterdata.ts` — `moods` array; gains an `audioFile` field per mood entry.
- `src/lib/types.ts` — `Mood` interface; gains optional `audioFile?: string`.
- `public/audio/` — new directory, six MP3s keyed by mood-id suffix (`calm.mp3`, `anxious.mp3`, `tired.mp3`, `energized.mp3`, `focused.mp3`, `restless.mp3`).
- `public/audio/SOURCES.md` — per-file source URL + license line for audit.
- `src/components/meditation-player/__tests__/MeditationPlayer.test.tsx` — one new test asserting the `<audio>` element renders with the expected `src`; mock `HTMLMediaElement.prototype.play` globally so other tests don't choke on jsdom.

## Tasks & Acceptance

**Execution:**
- [x] `src/lib/types.ts` — add `audioFile?: string` to the `Mood` interface.
- [x] `src/lib/masterdata.ts` — extend each of the six entries with `audioFile: '/audio/<suffix>.mp3'` (suffix = mood id minus `mood-` prefix).
- [ ] `public/audio/` — source six soft-ambient-pad loops (1–3 min, ≤ 3 MB, MP3) from Pixabay's music library (or Freesound CC0). Pick tracks matched to each mood's affect (calm = warm pad; anxious = grounding low drone; tired = dreamy float; energized = subtle pulse; focused = minimal drone; restless = slow soothing strings). **Transferred to Giku** — Pixabay is unreachable from this environment (web pages + CDN return 403). User will drop the 6 files into `public/audio/` directly.
- [x] `public/audio/SOURCES.md` — record source URL + license clause per file. _Scaffold written; per-file rows say `_TODO_` until Giku drops files in._
- [x] `src/components/meditation-player/MeditationPlayer.tsx` — render `<audio ref loop>` only when `mood.audioFile` is set. Add a fade primitive (inline; promote to `useAudioFade.ts` only if it exceeds ~40 lines) that ramps `.volume` to a target over a configurable duration via `setInterval`, cancelling any in-flight ramp. Wire the three triggers from the I/O matrix. Wrap `play()` in `.catch(() => {})`. Clean up interval + call `.pause()` on unmount.
- [x] `src/components/meditation-player/__tests__/MeditationPlayer.test.tsx` — add one test: renders `<audio>` with `src` ending in `/audio/anxious.mp3` for the anxious mood. In `beforeEach`, stub `HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve())` and `.pause = vi.fn()` so other tests aren't perturbed.

_Adjacent fix: `src/test/setup.ts` was created (importing `@testing-library/jest-dom/vitest`) to satisfy the pre-existing `vitest.config.ts` `setupFiles` reference — without it, `npm run test:run` could not start. Out of scope per spec but a precondition for the spec's own verification command._

**Acceptance Criteria:**
- Given the player is on `/play?…&moodId=mood-calm`, when the page loads, then `calm.mp3` is audible (after the ~400 ms ramp) at the slider's default 0.7 level.
- Given audio is playing, when the user clicks pause, then audio fades to silence within ~400 ms and the `<audio>` element ends in a paused state.
- Given a session reaches 0:00, when `CompletionScreen` mounts, then audio fades to silence over ~1.5 s and stays silent during the completion view.
- Given a browser that blocks autoplay, when the page loads, then no uncaught promise rejection reaches the console, and pressing play once produces audio.
- Given `npm run test:run` is invoked, when the suite runs, then no test that passed before this change starts failing, and the new audio test passes.

## Design Notes

A ~30-line fade primitive is enough — no Web Audio API or third-party lib needed. Shape:

```ts
function rampVolume(el: HTMLAudioElement, to: number, ms: number, cancel: { id: number | null }) {
  if (cancel.id) clearInterval(cancel.id)
  const from = el.volume, start = performance.now()
  cancel.id = window.setInterval(() => {
    const t = Math.min(1, (performance.now() - start) / ms)
    el.volume = from + (to - from) * t
    if (t === 1) { clearInterval(cancel.id!); cancel.id = null }
  }, 16)
}
```

License discipline: before downloading any file, copy its source URL + license clause into `SOURCES.md`. Pixabay's authoritative reference is https://pixabay.com/service/license-summary/ — re-confirm on each track's own page, not just the homepage.

## Verification

**Commands:**
- `npm run lint` — expected: no new errors in changed files.
- `npm run test:run` — expected: pre-existing failures unchanged; new audio test passes.
- `npm run dev`, then visit `http://localhost:3000/mood`, pick each of the six moods, start a session — expected: an ambient pad plays per mood, fades on pause/play/completion, slider attenuates.

**Manual checks:**
- `public/audio/SOURCES.md` lists URL + license clause for all six files.
- DevTools → Network → only one audio file fetched per session.

## Suggested Review Order

**Fade engine**

- Core primitive: interval-driven volume ramp with cancel-token pattern; this is the design heart.
  [`MeditationPlayer.tsx:23`](../../src/components/meditation-player/MeditationPlayer.tsx#L23)

- Play / pause / completion dispatcher — single effect, three branches, each branch sets up its own pending pause.
  [`MeditationPlayer.tsx:121`](../../src/components/meditation-player/MeditationPlayer.tsx#L121)

- Slider-driven ramp gated by a first-run skip so it doesn't override the mount-time play fade.
  [`MeditationPlayer.tsx:152`](../../src/components/meditation-player/MeditationPlayer.tsx#L152)

**Lifecycle & cleanup**

- Mount/unmount effect — initialises silent volume, registers cleanup that clears ramp + pending pause + `.pause()`s the element.
  [`MeditationPlayer.tsx:107`](../../src/components/meditation-player/MeditationPlayer.tsx#L107)

- `pendingPauseRef` + `clearPendingPause` — single-slot timeout that survives every state transition and unmount; addresses the rapid-toggle race surfaced in review.
  [`MeditationPlayer.tsx:65`](../../src/components/meditation-player/MeditationPlayer.tsx#L65)

- Completion branch schedules the actual `.pause()` after the 1.5 s fade so the looping element doesn't leak silently.
  [`MeditationPlayer.tsx:128`](../../src/components/meditation-player/MeditationPlayer.tsx#L128)

**JSX stability**

- Single return tree with `<audio>` at a stable index — prevents React from remounting the element when `isComplete` flips, which was breaking the completion fade.
  [`MeditationPlayer.tsx:176`](../../src/components/meditation-player/MeditationPlayer.tsx#L176)

**Mapping & types**

- Mood-to-file mapping inline on the existing master data — no separate module.
  [`masterdata.ts:4`](../../src/lib/masterdata.ts#L4)

- Optional `audioFile` keeps backwards compatibility with mood records that lack a track.
  [`types.ts:15`](../../src/lib/types.ts#L15)

**Test surface**

- jsdom doesn't implement `HTMLMediaElement.play/pause` — global stubs in `beforeEach` keep existing tests insulated from the new audio wiring.
  [`MeditationPlayer.test.tsx:26`](../../src/components/meditation-player/__tests__/MeditationPlayer.test.tsx#L26)

- New behavioural test: `<audio>` renders with the mood's `src` and `loop` attribute set.
  [`MeditationPlayer.test.tsx:129`](../../src/components/meditation-player/__tests__/MeditationPlayer.test.tsx#L129)

- Pre-existing `vitest.config.ts` `setupFiles` reference resolved with the minimal jest-dom registration that was missing from the repo.
  [`setup.ts:1`](../../src/test/setup.ts#L1)

- Sourcing checklist for the six audio files Giku will drop in — Pixabay/CC0 licensing reminders included.
  [`SOURCES.md:1`](../../public/audio/SOURCES.md#L1)

---

## Revision 1 — 2026-05-25

**Symptom:** With the shipped engine, every loop iteration is audibly interrupted (play → ~100–250 ms silence → play). The `<audio loop>` attribute is working as specified, but MP3 encoder delay + padding inside each file is decoded as silence at the loop boundary. Re-encoding the six files is unappealing (asset re-sourcing churn) and OGG-only would leave a class of devices without a fallback.

**Decision (renegotiated with Giku):** Replace the playback engine. The `<audio>`-element + `setInterval` ramp is removed; the player now uses Web Audio API.

**Constraint changes inside the frozen block:**

- _Lifted:_ "Fades use the `<audio>` element's `.volume` property with a JS ramp (rAF or interval), not the Web Audio API."
- _Lifted:_ "`<audio>` is `loop` so sessions longer than the track keep playing." → the looping is now done by `AudioBufferSourceNode.loop = true`.
- _Unchanged:_ asset location, license discipline, masterdata mapping, slider semantics, no-new-deps, mood-mapping precedence, exclusion list of files we don't touch.

**Why this fixes the gap:** `AudioContext.decodeAudioData()` returns raw PCM with the MP3 encoder padding stripped. Looping the resulting `AudioBuffer` is sample-accurate — there is no silent tail to play back. The same six MP3 files in `public/audio/` continue to work; no asset changes required.

**New I/O matrix rows (delta only):**

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Player mounts with `mood-calm`, `isPlaying=true` | `<MeditationPlayer mood={{id:'mood-calm',...}}>` | `AudioContext` created; `fetch(audioFile) → arrayBuffer → decodeAudioData → bufferSource(loop=true).start(0)`; gain ramps 0 → `volume` over ~400 ms once decoded | If `decodeAudioData`, `fetch`, or `ctx.resume()` rejects, swallow; UI stays silent. Next play-button click re-attempts `resume()`. |
| User pauses | `isPlaying` goes `true → false` | Gain ramps to 0 via `gain.linearRampToValueAtTime` over ~400 ms; source keeps running silently (no `.stop()` — `AudioBufferSourceNode` is one-shot and cannot restart). | N/A |
| User resumes after pause | `isPlaying` goes `false → true` | `ctx.resume()` if suspended; gain ramps 0 → `volume` over ~400 ms. | Resume rejection silently swallowed. |
| Timer reaches 0 | `isComplete` goes `false → true` | Gain ramps to 0 over ~1500 ms; source stays running until component unmounts (cheap; freed by `ctx.close()` on unmount). | N/A |
| Component unmounts mid-session | Player closed via X or route change | `source.stop()`; `ctx.close()`; any pending ramp is cancelled implicitly by closing the context. | Swallow `stop()` if source never started. |

**Code-map delta:**

- `src/components/meditation-player/MeditationPlayer.tsx` — `rampVolume(HTMLAudioElement, …)` becomes `rampGain(GainNode, AudioContext, …)`. No `<audio>` element is rendered. Refs change shape: `audioCtxRef`, `gainRef`, `sourceRef`, plus an `audioReady` state flag that gates the play/pause dispatcher until `decodeAudioData` resolves.
- `src/components/meditation-player/__tests__/MeditationPlayer.test.tsx` — the `renders an audio element with src…` assertion is replaced with a `fetch was called with mood.audioFile` assertion. `beforeEach` now installs a minimal `AudioContext` stub (jsdom has no Web Audio) and a `fetch` stub returning an empty `ArrayBuffer`. The `HTMLMediaElement.prototype.play/pause` stubs are no longer needed.

**Acceptance criteria deltas:**

- _Replace:_ "the `<audio>` element ends in a paused state" → "the gain node holds at 0 and no audio is audible".
- _Add:_ Given an MP3 loop file with encoder padding, when the source loops, then no perceptible gap is audible at the loop boundary (manual ear-test).

**Out of scope for this revision:**

- Migrating the asset files to OGG/Opus.
- Suspending the `AudioContext` on pause for battery (the spec's existing "in-memory only" slider semantics suggest sessions are short enough that this is not worth the complexity).
- A `useAudio` hook extraction — keep the logic inline until a second consumer appears.