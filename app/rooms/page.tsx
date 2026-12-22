import type { Metadata } from 'next'
import { RoomsView } from '@/components/rooms/rooms-view'

export const metadata: Metadata = { title: 'Rooms & Labs' }

export default function Page() {
  return <RoomsView />
}
