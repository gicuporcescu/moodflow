# MoodFlow — Component Inventory

All components are React client components (`'use client'`). Server components are limited to page files in `src/app/`.

---

## Mood Check-In Feature (`src/components/mood-check-in/`)

### `MoodCheckIn`
**File:** `MoodCheckIn.tsx`  
**Exported via:** `index.ts` barrel  
**Type:** Screen root / container

The top-level component for the `/mood` route. Renders the mood grid and manages the selected-mood state that controls whether the overlay is shown.

| Prop | Type | Description |
|------|------|-------------|
| _(none)_ | — | Reads `moods` from `masterdata.ts` directly |

**State:**
- `selectedMood: Mood | null` — which mood card was tapped

**Behaviour:**
- Renders a `MoodCard` for every entry in `masterdata.moods`
- When a card is tapped, opens `QuickStartOverlay` with a hardcoded `session` object
- On overlay "Start", calls `router.push('/play?…')` to navigate to the player
- On overlay close, clears `selectedMood`

---

### `MoodCard`
**File:** `MoodCard.tsx`  
**Type:** Presentational / interactive tile

A single mood selection button. Renders an emoji icon and text label inside a rounded card with hover/press animations.

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `icon` | `string` | ✓ | Emoji character |
| `label` | `string` | ✓ | Mood display name |
| `onSelect` | `() => void` | — | Called on click |

**Visual states:**
- Default: white background, subtle border
- Hover: teal border glow, icon scales up, label turns teal
- Active / pressed: `scale-[0.97]`, teal border

---

### `QuickStartOverlay`
**File:** `QuickStartOverlay.tsx`  
**Type:** Modal bottom-sheet

A slide-up bottom sheet that lets the user choose session duration and guidance level before starting.

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `session` | `Session` | ✓ | Session object supplying `durations[]`, `guidanceLevels[]`, `title`, `type`, `soundscape` |
| `onStart` | `(duration: Duration, guidance: GuidanceLevel) => void` | — | Called when Start button is tapped |
| `onClose` | `() => void` | — | Called when backdrop or X button is tapped |

**State:**
- `selectedDuration: Duration` — initialised to `session.durations[0]`
- `selectedGuidance: GuidanceLevel` — initialised to `session.guidanceLevels[0]`

**UI sections:**
1. Drag handle
2. Session header (type icon, title, soundscape label)
3. Duration pill row
4. Guidance option list with descriptions
5. Start button

---

## Meditation Player Feature (`src/components/meditation-player/`)

### `MeditationPlayerClient`
**File:** `MeditationPlayerClient.tsx`  
**Exported via:** `index.ts` barrel  
**Type:** Server→client boundary bridge

A thin wrapper that receives typed props from the `/play` server page and wires up navigation callbacks (`onEndSession`, `onComplete`) using `useRouter`. This separation keeps the server page clean and allows Next.js to handle the client hydration boundary correctly.

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `activeSession` | `ActiveSession` | ✓ | Session metadata (id, title, duration, guidance) |
| `mood` | `Mood` | ✓ | Selected mood (used for audio file selection) |

---

### `MeditationPlayer`
**File:** `MeditationPlayer.tsx`  
**Type:** Screen root / engine

The full-screen meditation experience. Owns the countdown timer, the Web Audio engine, and all playback controls.

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `activeSession` | `ActiveSession` | ✓ | Duration, title, guidance level |
| `mood` | `Mood` | ✓ | Used to select the audio file |
| `onTogglePlay` | `() => void` | — | External callback when play state changes |
| `onEndSession` | `() => void` | — | Called when the X (close) button is tapped |
| `onComplete` | `() => void` | — | Called when the Done button is tapped on the completion screen |

**State:**
- `secondsLeft` — countdown timer
- `isPlaying` — play/pause toggle
- `volume` — gain slider value (0–1, default 0.3)
- `showVolume` — volume slider popover visibility
- `isComplete` — whether the session has finished
- `bufferReady` — whether the audio buffer has been decoded

**Refs (audio engine):**
- `audioCtxRef` — `AudioContext`
- `gainNodeRef` — `GainNode` (master volume)
- `sourceNodeRef` — `AudioBufferSourceNode` (looping source)
- `audioBufferRef` — decoded `AudioBuffer`
- `playOffsetRef` — playback position for seamless resume
- `playStartCtxTimeRef` — audio context time at last play start
- `pendingPauseRef` — timeout ID for deferred `.stop()` after fade

**Layout:** Fixed full-screen overlay on `slate-950` background. Three sections: top bar (session info + X), center (BreathingVisualizer + timer + progress bar), bottom (volume button + play/pause button).

---

### `BreathingVisualizer`
**File:** `BreathingVisualizer.tsx`  
**Type:** Animated display

Three concentric animated rings (outer glow, middle, inner core) that pulse in sync with a breathing rhythm when `isPlaying` is `true`. A small teal center dot is always visible.

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `isPlaying` | `boolean` | ✓ | Controls whether the breathing animation runs |

**Animation classes** (defined in `globals.css`): `animate-breathe-outer`, `animate-breathe-mid`, `animate-breathe-inner`

---

### `CompletionScreen`
**File:** `CompletionScreen.tsx`  
**Type:** Presentational / completion state

Full-screen completion view shown when the session timer reaches zero.

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `session` | `ActiveSession` | ✓ | Used to display session title and duration in summary |
| `mood` | `Mood` | ✓ | Used to display mood icon and label in summary |
| `onComplete` | `() => void` | — | Called when the Done button is tapped |

**Displayed:** Success icon, "Session Complete" heading, session summary rows (session name, duration, mood), Done button.

---

## Install Prompt Feature (`src/components/install-prompt/`)

### `InstallPrompt`
**File:** `InstallPrompt.tsx`  
**Exported via:** `index.ts` barrel  
**Type:** Global utility / PWA

Mounted globally in `src/app/layout.tsx`. Detects platform and shows an appropriate install banner.

| Prop | Type | Description |
|------|------|-------------|
| _(none)_ | — | Self-contained; reads `navigator.userAgent` and `window` events |

**State:**
- `promptType: 'android' | 'ios' | null` — which banner variant to show (null = hidden)

**Behaviour:**
- **Android:** Listens for `beforeinstallprompt` event; shows Install button that calls `deferred.prompt()`
- **iOS:** Detects `iPad|iPhone|iPod` UA on non-standalone; shows 3-step manual instructions after a 3-second delay
- Suppresses itself if already dismissed within the last 7 days (stored in `localStorage` under key `moodflow-install-dismissed`)
- Never shows on the `/play` route

---

## Component Dependency Map

```
layout.tsx
  └── InstallPrompt

mood/page.tsx (server)
  └── MoodCheckIn
        ├── MoodCard (×6)
        └── QuickStartOverlay

play/page.tsx (server)
  └── MeditationPlayerClient
        └── MeditationPlayer
              ├── BreathingVisualizer
              └── CompletionScreen
```
