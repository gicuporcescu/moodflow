# MoodFlow — Source Tree Analysis

## Annotated Directory Tree

```
moodflow/                              ← project root
│
├── src/                               ← all application source
│   ├── app/                           ← Next.js App Router pages & layouts
│   │   ├── layout.tsx                 ← root layout: fonts, metadata, <InstallPrompt />
│   │   ├── page.tsx                   ← entry point: server redirect → /mood
│   │   ├── globals.css                ← Tailwind v4 base + custom keyframes (breathe, slide-up, fade-in)
│   │   ├── favicon.ico
│   │   ├── icon.tsx                   ← PWA icon generator (next/og, 192×192)
│   │   ├── manifest.ts                ← Web App Manifest route (/manifest)
│   │   ├── mood/
│   │   │   └── page.tsx               ← /mood route: renders MoodCheckIn
│   │   └── play/
│   │       └── page.tsx               ← /play route: validates params, renders MeditationPlayerClient
│   │
│   ├── components/                    ← feature-grouped UI components
│   │   ├── mood-check-in/             ← mood selection screen
│   │   │   ├── index.ts               ← barrel: exports MoodCheckIn
│   │   │   ├── MoodCheckIn.tsx        ← root screen component; manages selectedMood state
│   │   │   ├── MoodCard.tsx           ← single mood tile (hover/press animations)
│   │   │   └── QuickStartOverlay.tsx  ← bottom-sheet: duration + guidance pickers, Start button
│   │   │
│   │   ├── meditation-player/         ← full-screen meditation experience
│   │   │   ├── index.ts               ← barrel: exports MeditationPlayer, MeditationPlayerClient
│   │   │   ├── MeditationPlayerClient.tsx  ← server→client bridge; wires router navigation
│   │   │   ├── MeditationPlayer.tsx   ← timer, Web Audio engine, play/pause, volume
│   │   │   ├── BreathingVisualizer.tsx ← three animated concentric rings (CSS keyframes)
│   │   │   ├── CompletionScreen.tsx   ← post-session summary + Done button
│   │   │   └── __tests__/
│   │   │       └── MeditationPlayer.test.tsx  ← Vitest unit tests for player logic
│   │   │
│   │   └── install-prompt/            ← PWA install banner
│   │       ├── index.ts               ← barrel: exports InstallPrompt
│   │       └── InstallPrompt.tsx      ← Android (beforeinstallprompt) + iOS (manual) install flows
│   │
│   ├── lib/                           ← shared domain logic
│   │   ├── masterdata.ts              ← hardcoded moods array (source of truth pre-DB)
│   │   └── types.ts                   ← all domain TypeScript interfaces and type aliases
│   │
│   └── test/
│       └── setup.ts                   ← Vitest global setup: imports @testing-library/jest-dom/vitest
│
├── public/                            ← static assets served at /
│   └── audio/                         ← ambient MP3 loop files (must be sourced; see deferred work)
│       ├── calm.mp3                   ← (placeholder reference; file to be sourced)
│       └── SOURCES.md                 ← license audit log for audio files
│
├── _bmad-output/                      ← BMAD planning artifacts (not shipped)
│   └── implementation-artifacts/
│       ├── deferred-work.md           ← known deferred issues
│       └── spec-background-audio.md   ← feature spec for the audio engine
│
├── next.config.ts                     ← Next.js config (currently empty/default)
├── tsconfig.json                      ← TypeScript config (strict, bundler resolution, @/* alias)
├── vitest.config.ts                   ← Vitest config (jsdom, react plugin, @/* alias)
├── postcss.config.mjs                 ← PostCSS config for Tailwind v4
├── package.json                       ← dependencies and npm scripts
├── .env                               ← DATABASE_URL placeholder (not used)
├── CLAUDE.md                          ← project guidance for Claude Code
└── README.md                          ← standard create-next-app README
```

## Critical Folders Explained

| Folder | Purpose |
|--------|---------|
| `src/app/` | Next.js App Router pages. Server components live here. Each folder under `app/` maps to a URL segment. |
| `src/components/<feature>/` | Client components grouped by the screen/feature they belong to. Each group has an `index.ts` barrel. |
| `src/lib/` | Framework-agnostic domain logic: types (`types.ts`) and hardcoded data (`masterdata.ts`). |
| `src/test/` | Vitest global setup — currently just the jest-dom import that enables `toBeInTheDocument()` etc. |
| `public/audio/` | Ambient MP3 loops served at `/audio/*.mp3`. Referenced by `masterdata.ts`. Files must be sourced separately. |

## Entry Points

| File | Role |
|------|------|
| `src/app/layout.tsx` | Root HTML shell — applies fonts, global CSS, and mounts `<InstallPrompt />` |
| `src/app/page.tsx` | URL root `/` — immediately redirects to `/mood` |
| `src/app/mood/page.tsx` | `/mood` — first real screen |
| `src/app/play/page.tsx` | `/play` — second screen; param-gated |

## Cross-Component Data Flow

```
masterdata.ts (moods[])
      │
      ▼
MoodCheckIn          reads moods[], renders MoodCard per mood
      │  selectedMood (useState)
      ▼
QuickStartOverlay    duration + guidance pickers
      │  router.push('/play?sessionId=…&duration=…&guidance=…&moodId=…')
      ▼
play/page.tsx        reads + validates URL params, looks up mood from masterdata
      │  props: { activeSession, mood }
      ▼
MeditationPlayerClient  wires router navigation callbacks
      │
      ▼
MeditationPlayer     owns all session state, Web Audio, timer
  ├── BreathingVisualizer (isPlaying prop)
  └── CompletionScreen (on timer = 0)
```
