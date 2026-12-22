'use client'

import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { FlaskConical, LifeBuoy, Pencil, Plus, School, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchool } from '@/components/providers/school-store'
import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'
import { ConfirmButton } from '@/components/shared/confirm-button'
import { activeSessions, splitList, uid } from '@/lib/school-utils'
import type { Room } from '@/lib/types'

function RoomDialog({ room, onClose }: { room: Room; onClose: () => void }) {
  const { state, dispatch } = useSchool()
  const [draft, setDraft] = useState(room)
  const [equipment, setEquipment] = useState(room.equipment.join(', '))
  const [facilities, setFacilities] = useState(room.facilities.join(', '))
  const [error, setError] = useState('')
  const isNew = !state.rooms.some((r) => r.id === room.id)

  const save = () => {
    const name = draft.name.trim()
    if (!name) return setError('Enter a room name.')
    if (state.rooms.some((r) => r.id !== draft.id && r.name.toLowerCase() === name.toLowerCase()))
      return setError('A room with this name already exists.')
    const capacity = Math.round(draft.capacity)
    if (!(capacity >= 1 && capacity <= 500)) return setError('Capacity must be between 1 and 500.')
    if (draft.type === 'laboratory' && draft.subjectIds.length === 0) return setError('Select the subjects this lab supports.')
    dispatch({
      type: 'room/save',
      room: {
        ...draft,
        name,
        building: draft.building.trim(),
        capacity,
        equipment: splitList(equipment),
        facilities: splitList(facilities),
        subjectIds: draft.type === 'laboratory' ? draft.subjectIds : [],
        unavailableNote: draft.available ? '' : draft.unavailableNote.trim(),
      },
    })
    toast.success(isNew ? 'Room added.' : 'Room updated.')
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isNew ? 'Add room' : `Edit ${room.name}`}</DialogTitle>
          <DialogDescription>Capacity and lab subjects are used to suggest replacement rooms.</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="r-name">Name</Label>
              <Input id="r-name" value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="r-type">Type</Label>
              <NativeSelect id="r-type" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as Room['type'] })}>
                <NativeSelectOption value="classroom">Classroom</NativeSelectOption>
                <NativeSelectOption value="laboratory">Laboratory</NativeSelectOption>
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="r-building">Building / floor</Label>
              <Input id="r-building" value={draft.building} maxLength={60} onChange={(e) => setDraft({ ...draft, building: e.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="r-cap">Capacity</Label>
              <Input id="r-cap" type="number" min={1} max={500} value={draft.capacity} onChange={(e) => setDraft({ ...draft, capacity: Number(e.target.value) })} />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="r-eq">Equipment (comma separated)</Label>
              <Input id="r-eq" value={equipment} maxLength={200} onChange={(e) => setEquipment(e.target.value)} placeholder="Projector, Whiteboard" />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="r-fac">Facilities (comma separated)</Label>
              <Input id="r-fac" value={facilities} maxLength={200} onChange={(e) => setFacilities(e.target.value)} placeholder="Fume hood, Wheelchair access" />
            </div>
          </div>
          {draft.type === 'laboratory' && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">Subjects supported</legend>
              <div className="flex flex-wrap gap-2">
                {state.subjects.map((s) => (
                  <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1 text-sm">
                    <Checkbox
                      checked={draft.subjectIds.includes(s.id)}
                      onCheckedChange={(v) =>
                        setDraft({ ...draft, subjectIds: v ? [...draft.subjectIds, s.id] : draft.subjectIds.filter((id) => id !== s.id) })
                      }
                    />
                    {s.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <Label htmlFor="r-avail" className="flex flex-col items-start gap-0.5">
              <span>Available for use</span>
              <span className="text-xs font-normal text-muted-foreground">Turn off for long closures; lessons here will be flagged.</span>
            </Label>
            <Switch id="r-avail" checked={draft.available} onCheckedChange={(v) => setDraft({ ...draft, available: v })} />
          </div>
          {!draft.available && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="r-note">Reason</Label>
              <Input id="r-note" value={draft.unavailableNote} maxLength={120} onChange={(e) => setDraft({ ...draft, unavailableNote: e.target.value })} />
            </div>
          )}
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Save room</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function RoomsView() {
  const { state, dispatch, lookups } = useSchool()
  const [filter, setFilter] = useState<'all' | Room['type']>('all')
  const [editing, setEditing] = useState<Room | null>(null)
  const sessions = activeSessions(state.sessions)
  const slots = state.settings.days.length * state.settings.periods.length
  const list = state.rooms.filter((r) => filter === 'all' || r.type === filter)

  const blank = (): Room => ({
    id: uid('r'),
    name: '',
    type: 'classroom',
    building: '',
    capacity: 40,
    equipment: [],
    facilities: [],
    subjectIds: [],
    available: true,
    unavailableNote: '',
  })

  return (
    <>
      <PageHeader
        title="Rooms & Labs"
        description="Classrooms and laboratories with capacity, equipment and live availability."
        actions={
          <Button onClick={() => setEditing(blank())}>
            <Plus data-icon="inline-start" />
            Add room
          </Button>
        }
      />
      <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
        <TabsList>
          <TabsTrigger value="all">All ({state.rooms.length})</TabsTrigger>
          <TabsTrigger value="classroom">Classrooms</TabsTrigger>
          <TabsTrigger value="laboratory">Laboratories</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((r) => {
          const used = sessions.filter((s) => s.roomId === r.id).length
          const total = state.sessions.filter((s) => s.roomId === r.id).length
          const Icon = r.type === 'laboratory' ? FlaskConical : School
          return (
            <article key={r.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <h2 className="truncate font-semibold">{r.name}</h2>
                  <p className="text-xs text-muted-foreground">
                    {r.building || 'No location'} · seats {r.capacity}
                  </p>
                </div>
                <StatusBadge tone={r.available ? 'green' : 'red'}>{r.available ? 'Available' : 'Closed'}</StatusBadge>
              </div>
              {!r.available && r.unavailableNote && <p className="text-xs text-destructive">{r.unavailableNote}</p>}
              <div className="flex flex-wrap gap-1">
                {r.subjectIds.map((id) => (
                  <span key={id} className="rounded-md bg-primary/10 px-2 py-0.5 text-xs text-primary">
                    {lookups.subjectById.get(id)?.name}
                  </span>
                ))}
                {r.equipment.map((e) => (
                  <span key={e} className="rounded-md bg-muted px-2 py-0.5 text-xs">
                    {e}
                  </span>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                In use {used} of {slots} weekly slots ({Math.round((used / slots) * 100)}%)
              </p>
              <div className="flex flex-wrap gap-2">
                <Button nativeButton={false} size="sm" variant="outline" render={<Link href={`/rescue?q=${encodeURIComponent(`${r.name} unavailable today`)}`} />}>
                  <LifeBuoy data-icon="inline-start" />
                  Report closure
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(r)} aria-label={`Edit ${r.name}`}>
                  <Pencil />
                </Button>
                <ConfirmButton
                  trigger={
                    <Button size="sm" variant="ghost" aria-label={`Delete ${r.name}`}>
                      <Trash2 />
                    </Button>
                  }
                  title={`Delete ${r.name}?`}
                  description={total > 0 ? `${total} lesson(s) use this room. Move them before deleting.` : 'This removes the room permanently.'}
                  confirmLabel="Delete"
                  destructive
                  onConfirm={() => {
                    if (total > 0) return toast.error('Move lessons out of this room first.')
                    dispatch({ type: 'room/delete', id: r.id })
                    toast.success('Room deleted.')
                  }}
                />
              </div>
            </article>
          )
        })}
      </div>
      {editing && <RoomDialog key={editing.id} room={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
