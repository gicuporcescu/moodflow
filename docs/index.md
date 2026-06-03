# MoodFlow — Documentation Index

> Primary entry point for AI-assisted development and human contributors.

---

## Project Overview

| Attribute | Value |
|-----------|-------|
| **Type** | Web application (PWA), monolith |
| **Primary language** | TypeScript |
| **Framework** | Next.js 16 + React 19 |
| **Architecture** | Two-screen App Router flow; URL params as cross-route state |
| **Audio** | Web Audio API (gap-free ambient loops) |
| **Database** | Not wired up |

---

## Quick Reference

- **Tech stack:** Next.js 16, React 19, TypeScript, Tailwind CSS v4, Vitest
- **Entry point:** `src/app/layout.tsx` → `src/app/page.tsx` → redirect to `/mood`
- **Master data:** `src/lib/masterdata.ts` — all mood records
- **Domain types:** `src/lib/types.ts` — all TypeScript interfaces
- **Dev server:** `npm run dev` → http://localhost:3000
- **Tests:** `npm run test:run`

---

## Generated Documentation

| Document | Description |
|----------|-------------|
| [Project Overview](./project-overview.md) | Purpose, capabilities, known deferred work, tech summary |
| [Architecture](./architecture.md) | Route map, data architecture, component model, audio engine, state management |
| [Source Tree Analysis](./source-tree-analysis.md) | Annotated directory tree, critical folders, data flow diagram |
| [Component Inventory](./component-inventory.md) | All 8 components with props, state, and behaviour documentation |
| [Data Models](./data-models.md) | All TypeScript interfaces, type aliases, and the `moods` master data table |
| [Development Guide](./development-guide.md) | Setup, scripts, path aliases, styling, adding moods, testing, deployment |

---

## Existing Documentation

| Document | Description |
|----------|-------------|
| [README.md](../README.md) | Standard create-next-app README (getting started, Next.js links) |
| [CLAUDE.md](../CLAUDE.md) | Project guidance for Claude Code (commands, stack, architecture rules) |
| [deferred-work.md](../_bmad-output/implementation-artifacts/deferred-work.md) | Known issues deferred from previous development iterations |
| [spec-background-audio.md](../_bmad-output/implementation-artifacts/spec-background-audio.md) | Feature spec for the Web Audio engine (including the Revision 1 rationale) |
| [public/audio/SOURCES.md](../public/audio/SOURCES.md) | License audit log for ambient audio files |

---

## Getting Started

```bash
npm install
npm run dev
# → http://localhost:3000
```

For full setup instructions including test configuration, audio sourcing, and deployment: see the [Development Guide](./development-guide.md).

---

## Key Design Decisions

1. **URL params as cross-route state** — no client store, no Context. Simple and debuggable.
2. **Web Audio API instead of `<audio>`** — eliminates the MP3 encoder-padding gap at loop boundaries.
3. **Hardcoded master data** — `masterdata.ts` is the source of truth until a Prisma schema is introduced.
4. **All interactive code is `'use client'`** — server components remain at the page level only.

---

*Documentation generated on 2026-06-03 via the BMad Document Project workflow (exhaustive scan).*
