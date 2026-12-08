import type { Metadata } from 'next'
import { SessionStudio } from '@/components/session-studio'

export const metadata: Metadata = {
  title: 'Session studio · Moodflow',
  description: 'Generate narration and ambience tracks for meditation sessions in the browser',
}

export default function StudioPage() {
  return <SessionStudio />
}
