# MoodFlow — Data Models

All domain types live in `src/lib/types.ts`. There is no live database; all runtime data is either hardcoded in `src/lib/masterdata.ts` or held in React component state.

---

## Type Aliases

```typescript
// src/lib/types.ts

type SessionType   = 'sleep' | 'morning' | 'body scan' | 'focus'
type GuidanceLevel = 'none' | 'light' | 'full'
type Duration      = 5 | 10 | 15 | 30          // minutes
```

---

## Interfaces

### `Mood`

Represents a selectable emotional state. The primary entity in the application.

```typescript
interface Mood {
  id: string          // e.g. 'mood-calm'
  label: string       // e.g. 'Calm'
  icon: string        // emoji, e.g. '🌿'
  audioFile?: string  // path to ambient MP3 under /audio/, e.g. '/audio/calm.mp3'
}
```

**Populated by:** `src/lib/masterdata.ts` (`moods` array — 6 entries)  
**Used by:** `MoodCheckIn`, `MoodCard`, `MeditationPlayer`, `CompletionScreen`, `/play` page

---

### `Session`

Configuration for a meditation session type. Currently hardcoded inline in `MoodCheckIn` (not loaded from a data source).

```typescript
interface Session {
  id: string
  title: string
  type: SessionType
  durations: Duration[]            // available duration options
  guidanceLevels: GuidanceLevel[]  // available guidance options
  soundscape: string               // display label, e.g. 'Rain'
  moodIds: string[]                // which moods this session is appropriate for
}
```

**Note:** `soundscape` is displayed in `QuickStartOverlay` but does not yet drive audio selection — all audio comes from `Mood.audioFile`.

---

### `ActiveSession`

The resolved, user-configured session that is passed to the player. Created in `MoodCheckIn` and serialised into URL params; deserialised and reconstructed in `/play/page.tsx`.

```typescript
interface ActiveSession {
  id: string
  title: string
  selectedDuration: number      // the user's chosen duration in minutes
  selectedGuidance: GuidanceLevel
}
```

**Cross-route encoding:**

| Field | URL param |
|-------|-----------|
| `id` | `sessionId` |
| `selectedDuration` | `duration` |
| `selectedGuidance` | `guidance` |
| _(mood lookup)_ | `moodId` → resolved from `masterdata.moods` |

---

### `User`

Defined but not used in any current component or route.

```typescript
interface User {
  id: string
  name: string
  avatarUrl?: string
}
```

---

### `CompletedSession`

Defined but not yet persisted anywhere (no API route, no database write).

```typescript
interface CompletedSession {
  id: string
  sessionTitle: string
  sessionType: SessionType
  moodLabel: string
  moodIcon: string
  duration: number
  completedAt: string    // ISO 8601 date string
}
```

---

### `MoodSummary`

A lightweight reference used within `Stats`.

```typescript
interface MoodSummary {
  label: string
  icon: string
}
```

---

### `Stats`

Defined but not computed or displayed anywhere yet.

```typescript
interface Stats {
  totalSessions: number
  currentStreak: number
  mostCommonMood: MoodSummary
}
```

---

## Master Data

### `moods` array (`src/lib/masterdata.ts`)

The live source of truth for all mood records. Typed as `Mood[]`.

| id | label | icon | audioFile |
|----|-------|------|-----------|
| `mood-calm` | Calm | 🌿 | `/audio/calm.mp3` |
| `mood-anxious` | Anxious | 🌊 | `/audio/calm.mp3` ⚠️ |
| `mood-tired` | Tired | 🌙 | `/audio/calm.mp3` ⚠️ |
| `mood-energized` | Energized | ⚡ | `/audio/calm.mp3` ⚠️ |
| `mood-focused` | Focused | 🎯 | `/audio/calm.mp3` ⚠️ |
| `mood-restless` | Restless | 💨 | `/audio/calm.mp3` ⚠️ |

> ⚠️ All moods currently point to the same placeholder file. Each should reference its own mood-specific MP3 once files are sourced.

---

## Future Database Considerations

When Prisma / SQLite is wired up, the expected mapping would be:

| TypeScript type | Database table |
|----------------|---------------|
| `Mood` | `moods` |
| `Session` | `sessions` |
| `CompletedSession` | `completed_sessions` |
| `User` | `users` |
| `Stats` | computed / view |

The `DATABASE_URL="file:./dev.db"` in `.env` is a placeholder from the project scaffold. No schema, migrations, or `PrismaClient` singleton exist yet.
