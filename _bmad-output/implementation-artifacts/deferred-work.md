# Deferred Work

Pre-existing or out-of-scope findings surfaced during quick-dev iterations but
not addressed in the originating story. Drain when convenient or roll into a
future quick-dev session.

## From `spec-background-audio.md` (2026-05-17)

- **`vi.useFakeTimers()` + `performance.now()` mismatch in audio ramp tests.**
  Source: edge-case-hunter review of background-audio change.
  Detail: `rampVolume` measures elapsed time via `performance.now()`, which
  Vitest's `vi.useFakeTimers()` does not fake by default. Any future test
  that advances fake timers and asserts on intermediate `el.volume` values
  during a ramp will see the ramp stuck at the start (`t = 0`) because
  `performance.now() - start ≈ 0` while the fake interval callback fires.
  Resolution path: when adding ramp-progress tests, opt `performance` into
  the fake-timer set via `vi.useFakeTimers({ toFake: ['setInterval',
  'clearInterval', 'performance'] })`, or refactor `rampVolume` to count
  ticks instead of wall time.
  Not currently impacting tests (no ramp-progress assertions exist yet).

- **Stale assertions in `src/components/meditation-player/__tests__/MeditationPlayer.test.tsx`.**
  Source: encountered during quick-dev verification.
  Detail: Commit `0b633c3` ("Remove unused soundscape and session type
  elements from MeditationPlayer components") stripped the `type` and
  `soundscape` UI but left two tests asserting on `'body scan'` and
  `'Rain'` text that no longer renders. Tests fail under
  `npm run test:run`.
  Resolution path: drop or rewrite those two assertions to match the
  current `MeditationPlayer` / `CompletionScreen` rendered output.
