# MoodFlow — Architecture

## Executive Summary

MoodFlow is a Next.js 16 App Router application with a deliberately thin architecture: two routes, no API layer, no client-side state library, and no live database. State travels between screens entirely through URL search params. All master data is hardcoded. This keeps the surface area small and the reasoning model simple — a deliberate choice at the current stage of the product.

## Technology Stack

| Category | Technology | Version | Notes |
|----------|-----------|---------|-------|
| Framework | Next.js | ^16.2.6 | App Router only; no Pages Router |
| UI library | React | 19.2.3 | Concurrent features available |
| Language | TypeScript | ^5 | Strict mode enabled |
| Styling | Tailwind CSS | ^4 | PostCSS plugin; no `tailwind.config.js`; styles in `globals.css` |
| Icons | Lucide React | ^0.563.0 | Tree-shakeable SVG icon set |
| Fonts | DM Sans, IBM Plex Mono | via `next/font/google` | CSS variables `--font-dm-sans`, `--font-ibm-plex-mono` |
| Audio | Web Audio API | native | Gap-free looping via `AudioBufferSourceNode.loop = true` |
| Testing | Vitest | ^4 | jsdom environment; Testing Library |
| PWA | Web App Manifest + SW | native | Install prompt component; `/sw.js` service worker |
| DB client | @prisma/client | ^6.19.2 | Listed as dependency but **not wired up** |

## Architecture Pattern

**Layered page-component model with URL-as-state.**

```
Route (Server Component)
  └─ validates URL params → redirect on invalid
  └─ reads master data
  └─ renders Client Component with typed props
        └─ owns interactive state (useState, useRef)
        └─ calls router.push() to navigate forward
```

There is no global store, no Context providers, and no API routes. Each page is a clean boundary that reads its inputs from the URL and writes its outputs back to the URL.

## Route Map

```
/              src/app/page.tsx          Server — redirects to /mood
/mood          src/app/mood/page.tsx     Server — renders MoodCheckIn client component
/play          src/app/play/page.tsx     Server — validates params, renders MeditationPlayerClient
```

### `/play` param contract

| Param | Type | Validation |
|-------|------|-----------|
| `sessionId` | string | required; non-empty |
| `duration` | number (5\|10\|15\|30) | required; parsed as `Duration` |
| `guidance` | `none`\|`light`\|`full` | required; cast as `GuidanceLevel` |
| `moodId` | string | required; must match a record in `moods` master data |

Any missing or unmatched param causes an immediate `redirect('/mood')`.

## Data Architecture

### Master Data (hardcoded)

`src/lib/masterdata.ts` is the single source of truth for all mood records until a database is introduced.

```typescript
// Six moods, each with an optional audio file path
export const moods: Mood[] = [
  { id: 'mood-calm',      label: 'Calm',      icon: '🌿', audioFile: '/audio/calm.mp3' },
  { id: 'mood-anxious',   label: 'Anxious',   icon: '🌊', audioFile: '/audio/calm.mp3' },
  { id: 'mood-tired',     label: 'Tired',     icon: '🌙', audioFile: '/audio/calm.mp3' },
  { id: 'mood-energized', label: 'Energized', icon: '⚡', audioFile: '/audio/calm.mp3' },
  { id: 'mood-focused',   label: 'Focused',   icon: '🎯', audioFile: '/audio/calm.mp3' },
  { id: 'mood-restless',  label: 'Restless',  icon: '💨', audioFile: '/audio/calm.mp3' },
]
```

> **Note:** All six moods currently reference the same audio file (`calm.mp3`). Per-mood files (`anxious.mp3`, `tired.mp3`, etc.) need to be sourced and placed in `public/audio/`.

### Database (not yet wired)

`@prisma/client` is installed. `DATABASE_URL="file:./dev.db"` exists in `.env`. No `prisma/` directory, no schema, no migrations. Treat all data as in-memory / hardcoded.

## Component Architecture

```
src/components/
├── mood-check-in/
│   ├── MoodCheckIn.tsx          'use client' — root of the mood screen
│   ├── MoodCard.tsx             'use client' — individual mood tile
│   ├── QuickStartOverlay.tsx    'use client' — bottom-sheet session configurator
│   └── index.ts                 barrel export
│
├── meditation-player/
│   ├── MeditationPlayer.tsx     'use client' — timer, Web Audio engine, controls
│   ├── MeditationPlayerClient.tsx 'use client' — router bridge (server→client boundary)
│   ├── BreathingVisualizer.tsx  'use client' — animated breathing rings
│   ├── CompletionScreen.tsx     'use client' — post-session summary
│   └── index.ts                 barrel export
│
└── install-prompt/
    ├── InstallPrompt.tsx        'use client' — PWA install banner (Android + iOS)
    └── index.ts                 barrel export
```

**Every interactive component carries `'use client'`.** Server components are limited to page files in `src/app/`.

## Audio Engine

`MeditationPlayer` manages audio using the **Web Audio API** rather than an `<audio>` HTML element. This eliminates the audible gap at loop boundaries caused by MP3 encoder padding.

```
fetch(mood.audioFile)
  → arrayBuffer()
  → AudioContext.decodeAudioData()   ← strips MP3 encoder padding → raw PCM
  → AudioBufferSourceNode (loop=true)  ← sample-accurate gap-free loop
  → GainNode (volume control)
  → AudioContext.destination
```

Volume transitions use `GainNode.gain.linearRampToValueAtTime()` rather than a `setInterval` ramp, producing smooth fades without blocking the main thread.

| Transition | Fade duration |
|-----------|--------------|
| Play (mount / resume) | 400 ms |
| Pause | 400 ms |
| Session complete | 1500 ms |
| Volume slider drag | 200 ms |

## PWA Architecture

```
src/app/
├── manifest.ts        → /manifest  (Web App Manifest)
├── icon.tsx           → /icon      (192×192 PNG, generated via next/og)
└── layout.tsx         → mounts <InstallPrompt /> globally

public/
└── sw.js              (must be authored; registered by InstallPrompt on mount)
```

The install prompt auto-suppresses for 7 days after dismissal (stored in `localStorage`), never shows on `/play`, and branches between Android (native `beforeinstallprompt`) and iOS (manual step-by-step instructions).

## State Management

| Scope | Mechanism | Where |
|-------|-----------|-------|
| Cross-route handoff | URL search params | `router.push('/play?...')` in `MoodCheckIn` |
| Mood selection | `useState<Mood\|null>` | `MoodCheckIn` |
| Session config (duration, guidance) | `useState` | `QuickStartOverlay` |
| Playback (playing, volume, timer, complete) | `useState` + `useRef` | `MeditationPlayer` |
| Audio refs (context, gain, source, buffer) | `useRef` | `MeditationPlayer` |
| Install prompt visibility | `useState` + `localStorage` | `InstallPrompt` |

There is no global store, no React Context, and no persistence beyond the install-prompt dismissal timestamp.

## Testing Strategy

```
src/
├── test/
│   └── setup.ts       → imports @testing-library/jest-dom/vitest
└── components/
    └── meditation-player/
        └── __tests__/
            └── MeditationPlayer.test.tsx
```

- **Framework:** Vitest with jsdom environment
- **Mocking:** `vi.stubGlobal('AudioContext', ...)` + `global.fetch` stub + `vi.useFakeTimers()`
- **Coverage:** Timer countdown, play/pause, session completion, end-session callback, Web Audio API usage

> **Known issue:** Two assertions asserting on `'body scan'` and `'Rain'` text are stale (the UI elements were removed) and currently fail under `npm run test:run`. See `_bmad-output/implementation-artifacts/deferred-work.md`.

## Deployment Architecture

No CI/CD pipeline is configured in the repository. The recommended deployment target is **Vercel** (standard Next.js App Router support, zero-config). Any static export host can also work if `/play` dynamic params are handled via rewrites.

### Environment Variables

| Variable | Purpose | Status |
|----------|---------|--------|
| `DATABASE_URL` | Prisma database connection | Placeholder only; not used |

## Architectural Constraints & Layer Rules

1. **Master data in `src/lib/masterdata.ts`** — treat as source of truth until a DB schema exists.
2. **Domain types in `src/lib/types.ts`** — import `Mood`, `Session`, `ActiveSession`, etc. from here; do not redefine locally.
3. **Server components only in `src/app/*/page.tsx`** — no `'use client'` at the page level.
4. **URL-params as cross-route state** — do not introduce context/store for cross-route data until the requirement clearly outgrows URL params.
5. **No `<audio>` element** — audio playback must go through Web Audio API to keep loop gaps eliminated.
6. **No new runtime dependencies** for audio (no Howler.js, no `use-sound`).
