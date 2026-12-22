import { Suspense } from 'react'
import type { Metadata } from 'next'
import { RescueView } from '@/components/rescue/rescue-view'

export const metadata: Metadata = { title: 'Rescue Assistant' }

export default function RescuePage() {
  return (
    <Suspense>
      <RescueView />
    </Suspense>
  )
}
