# MoodFlow — Project Overview

> Meditation matched to your mood.

## What It Is

MoodFlow is a progressive web app (PWA) that pairs a user's current emotional state with a guided or ambient meditation session. The experience is intentionally minimal: pick a mood, choose a duration and guidance level, meditate, done.

## At a Glance

| Attribute | Value |
|-----------|-------|
| **Type** | Web application (PWA) |
| **Repository structure** | Monolith |
| **Primary language** | TypeScript |
| **Framework** | Next.js 16 (App Router) |
| **UI library** | React 19 |
| **Styling** | Tailwind CSS v4 |
| **Test runner** | Vitest + jsdom + Testing Library |
| **Audio engine** | Web Audio API (gap-free looping) |
| **Database** | Not wired up (Prisma listed as dependency; no schema) |

## Two-Screen Flow

```
/ (server redirect)
  └─▶  /mood          ← mood selection + session configuration
         └─▶  /play   ← full-screen meditation player
                └─▶  /mood  (on session complete or exit)
```

State travels between screens entirely through URL search params — no client-side store or server sessions.

## Moods Supported

| ID | Label | Icon |
|----|-------|------|
| `mood-calm` | Calm | 🌿 |
| `mood-anxious` | Anxious | 🌊 |
| `mood-tired` | Tired | 🌙 |
| `mood-energized` | Energized | ⚡ |
| `mood-focused` | Focused | 🎯 |
| `mood-restless` | Restless | 💨 |

## Tech Stack Summary

```
┌─────────────────────────────────────────────────────┐
│  Browser / PWA                                      │
│  ┌───────────────────────────────────────────────┐  │
│  │  Next.js 16  (App Router, server components)  │  │
│  │  React 19    (client components + hooks)      │  │
│  │  Tailwind CSS v4  (PostCSS plugin, globals.css│  │
│  │  Lucide React    (icon set)                   │  │
│  │  Web Audio API   (gap-free ambient audio)     │  │
│  └───────────────────────────────────────────────┘  │
│  No backend API. No database (yet). No auth.        │
└─────────────────────────────────────────────────────┘
```

## PWA Capabilities

- Web App Manifest (`/manifest`) — standalone display, teal theme colour, dark background
- Install prompt component (`InstallPrompt`) handles both Android (`beforeinstallprompt`) and iOS (manual Share → Add to Home Screen steps)
- Service worker registered at runtime via `navigator.serviceWorker.register('/sw.js')`

## Known Deferred Work

- **Audio files not yet present.** `public/audio/*.mp3` are referenced by `masterdata.ts` but the actual files must be sourced and dropped in by the developer (Pixabay / CC0 licensed).
- **Prisma / database not wired.** `@prisma/client` is installed but no schema, migrations, or `DATABASE_URL`-backed code exist. Treat all data as hardcoded for now.
- **Session data hardcoded.** `QuickStartOverlay` is passed a hardcoded `session` object from `MoodCheckIn` rather than loading from a data source.
- **Stale test assertions.** Two assertions in `MeditationPlayer.test.tsx` reference removed UI text (`'body scan'`, `'Rain'`) and currently fail. See `_bmad-output/implementation-artifacts/deferred-work.md` for details.

## Links to Detailed Docs

- [Architecture](./architecture.md)
- [Source Tree Analysis](./source-tree-analysis.md)
- [Component Inventory](./component-inventory.md)
- [Data Models](./data-models.md)
- [Development Guide](./development-guide.md)
