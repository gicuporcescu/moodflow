# MoodFlow — Development Guide

## Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| Node.js | ≥ 20 (LTS recommended) | Matches `@types/node ^20` |
| npm | ≥ 10 | Comes with Node 20+ |
| Git | any modern | — |

No database server is required. No Docker setup. No environment variables are needed for local development (the `DATABASE_URL` in `.env` is unused).

---

## Getting Started

```bash
# 1. Clone
git clone <repo-url> moodflow
cd moodflow

# 2. Install dependencies
npm install

# 3. Start the dev server
npm run dev
```

Open **http://localhost:3000** — the app immediately redirects to `/mood`.

---

## Available Scripts

| Command | What it does |
|---------|-------------|
| `npm run dev` | Next.js dev server on http://localhost:3000 (fast refresh, turbopack) |
| `npm run build` | Production build to `.next/` |
| `npm start` | Serve the production build (requires `npm run build` first) |
| `npm run lint` | ESLint via `eslint-config-next` (core-web-vitals + typescript presets) |
| `npm test` | Vitest in watch mode |
| `npm run test:run` | Vitest one-shot (CI mode) |

### Running a single test file

```bash
npx vitest run src/components/meditation-player/__tests__/MeditationPlayer.test.tsx
```

### Running tests matching a name substring

```bash
npx vitest run -t "counts down"
```

---

## Project Structure Quick Reference

```
src/app/          → Next.js pages (server components + layouts)
src/components/   → React client components (grouped by feature)
src/lib/          → Domain types (types.ts) and master data (masterdata.ts)
src/test/         → Vitest global setup (setup.ts)
public/audio/     → Ambient MP3 files (must be sourced separately)
```

Full tree: see [source-tree-analysis.md](./source-tree-analysis.md).

---

## Path Alias

The TypeScript config maps `@/*` → `./src/*`. Use this throughout:

```typescript
import { moods } from '@/lib/masterdata'
import type { Mood } from '@/lib/types'
import { MoodCheckIn } from '@/components/mood-check-in'
```

---

## Styling

Tailwind CSS v4 is configured as a PostCSS plugin. There is **no `tailwind.config.js`** — all customisation goes in `src/app/globals.css`.

Custom keyframes and utilities (breathing animations, slide-up, fade-in) are defined there:

```css
/* src/app/globals.css */
@keyframes breathe-inner { … }
@keyframes breathe-mid   { … }
@keyframes breathe-outer { … }
@keyframes slide-up      { … }
@keyframes fade-in       { … }
```

Fonts are loaded in `src/app/layout.tsx` via `next/font/google` and exposed as CSS variables:
- `--font-dm-sans` → body text
- `--font-ibm-plex-mono` → timer display

---

## Adding a New Mood

1. **Add an entry to `src/lib/masterdata.ts`:**

```typescript
{ id: 'mood-grateful', label: 'Grateful', icon: '🙏', audioFile: '/audio/grateful.mp3' }
```

2. **Source a Pixabay / CC0 ambient MP3** and place it at `public/audio/grateful.mp3`. Record the source URL and license in `public/audio/SOURCES.md`.

3. The mood will automatically appear on the `/mood` screen — no other changes needed.

---

## Adding a New Session Type

1. Add a new value to the `SessionType` union in `src/lib/types.ts`.
2. Add an icon entry to the `typeIcons` map in `QuickStartOverlay.tsx`.
3. Create or update sessions in whatever data source is used (currently hardcoded in `MoodCheckIn.tsx`).

---

## Audio Engine Notes

MoodFlow uses the **Web Audio API** (not `<audio>` elements) to achieve gap-free looping. Key files:

- `src/components/meditation-player/MeditationPlayer.tsx` — owns the `AudioContext`, `GainNode`, and `AudioBufferSourceNode`
- `public/audio/*.mp3` — MP3 files are decoded via `decodeAudioData()` which strips encoder padding, giving sample-accurate loops

Volume fades use `GainNode.gain.linearRampToValueAtTime()` — **do not** use `setInterval` on `.volume` for new audio code in this project.

---

## Testing Notes

### Test setup

`src/test/setup.ts` imports `@testing-library/jest-dom/vitest` to enable matcher extensions (`toBeInTheDocument`, `toHaveTextContent`, etc.). This is required by `vitest.config.ts`'s `setupFiles` option.

### Mocking the Web Audio API

jsdom does not implement Web Audio. Tests must stub `AudioContext`:

```typescript
vi.stubGlobal('AudioContext', vi.fn(function () {
  return {
    currentTime: 0,
    destination: {},
    createGain: vi.fn(() => ({ gain: { … }, connect: vi.fn() })),
    createBufferSource: vi.fn(() => ({ buffer: null, loop: false, connect: vi.fn(), start: vi.fn(), stop: vi.fn() })),
    resume: vi.fn(() => Promise.resolve()),
    close: vi.fn(() => Promise.resolve()),
    decodeAudioData: vi.fn(() => Promise.resolve({ duration: 120 } as AudioBuffer)),
  }
}))
```

Also stub `global.fetch` to return an empty `ArrayBuffer`.

### Known failing tests

Two assertions in `MeditationPlayer.test.tsx` check for `'body scan'` and `'Rain'` which were removed from the UI. These currently fail. See `_bmad-output/implementation-artifacts/deferred-work.md` for the resolution path.

---

## PWA / Service Worker

The service worker file (`public/sw.js`) must be created manually — it is not yet present in the repository. `InstallPrompt.tsx` attempts to register it at runtime:

```typescript
navigator.serviceWorker.register('/sw.js')
```

Without this file, the registration silently fails (`.catch` is handled). The app works normally; you just won't get offline caching.

---

## Linting

```bash
npm run lint
```

Uses `eslint-config-next` with `core-web-vitals` and TypeScript presets. Configured in `eslint.config.mjs` (flat config format). No custom rules at this time.

---

## Deployment

The recommended deployment target is **Vercel** (zero-config for Next.js App Router). Push to the default branch and Vercel will detect and build automatically.

For other hosts, run `npm run build` and deploy the `.next/` output with a Node.js runtime (not static export, because `/play` uses dynamic search params).
