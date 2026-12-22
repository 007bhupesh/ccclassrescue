'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useSchool } from '@/components/providers/school-store'
import { PageHeader } from '@/components/shared/page-header'
import { ConfirmButton } from '@/components/shared/confirm-button'
import { activeSessions, classLabel, uid } from '@/lib/school-utils'
import type { SchoolClass } from '@/lib/types'

function ClassDialog({ schoolClass, onClose }: { schoolClass: SchoolClass; onClose: () => void }) {
  const { state, dispatch } = useSchool()
  const [draft, setDraft] = useState(schoolClass)
  const [error, setError] = useState('')
  const isNew = !state.classes.some((c) => c.id === schoolClass.id)

  const save = () => {
    const grade = draft.grade.trim()
    const section = draft.section.trim().toUpperCase()
    if (!grade || !section) return setError('Enter both grade and section.')
    if (state.classes.some((c) => c.id !== draft.id && c.grade === grade && c.section.toUpperCase() === section))
      return setError('This class already exists.')
    const size = Math.round(draft.size)
    if (!(size >= 1 && size <= 200)) return setError('Class size must be between 1 and 200.')
    dispatch({ type: 'class/save', schoolClass: { ...draft, grade, section, size } })
    toast.success(isNew ? 'Class added.' : 'Class updated.')
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isNew ? 'Add class' : `Edit ${classLabel(schoolClass)}`}</DialogTitle>
          <DialogDescription>Class size is checked against room capacity.</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="c-grade">Grade</Label>
              <Input id="c-grade" value={draft.grade} maxLength={10} onChange={(e) => setDraft({ ...draft, grade: e.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="c-section">Section</Label>
              <Input id="c-section" value={draft.section} maxLength={4} onChange={(e) => setDraft({ ...draft, section: e.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="c-size">Students</Label>
              <Input id="c-size" type="number" min={1} max={200} value={draft.size} onChange={(e) => setDraft({ ...draft, size: Number(e.target.value) })} />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="c-teacher">Class teacher</Label>
            <NativeSelect id="c-teacher" value={draft.classTeacherId ?? ''} onChange={(e) => setDraft({ ...draft, classTeacherId: e.target.value || null })}>
              <NativeSelectOption value="">None</NativeSelectOption>
              {state.teachers.map((t) => (
                <NativeSelectOption key={t.id} value={t.id}>
                  {t.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="c-room">Home room</Label>
            <NativeSelect id="c-room" value={draft.homeRoomId ?? ''} onChange={(e) => setDraft({ ...draft, homeRoomId: e.target.value || null })}>
              <NativeSelectOption value="">None</NativeSelectOption>
              {state.rooms
                .filter((r) => r.type === 'classroom')
                .map((r) => (
                  <NativeSelectOption key={r.id} value={r.id}>
                    {r.name} ({r.capacity})
                  </NativeSelectOption>
                ))}
            </NativeSelect>
          </div>
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Save class</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function ClassesView() {
  const { state, dispatch, lookups } = useSchool()
  const [editing, setEditing] = useState<SchoolClass | null>(null)
  const sessions = activeSessions(state.sessions)

  return (
    <>
      <PageHeader
        title="Classes"
        description={`${state.classes.length} sections, ${state.classes.reduce((n, c) => n + c.size, 0)} students in total.`}
        actions={
          <Button onClick={() => setEditing({ id: uid('c'), grade: '', section: '', size: 35, classTeacherId: null, homeRoomId: null })}>
            <Plus data-icon="inline-start" />
            Add class
          </Button>
        }
      />
      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Class</TableHead>
              <TableHead>Students</TableHead>
              <TableHead>Class teacher</TableHead>
              <TableHead>Home room</TableHead>
              <TableHead>Weekly lessons</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {state.classes.map((c) => {
              const room = c.homeRoomId ? lookups.roomById.get(c.homeRoomId) : undefined
              const total = state.sessions.filter((s) => s.classId === c.id).length
              return (
                <TableRow key={c.id}>
                  <TableCell className="font-semibold">{classLabel(c)}</TableCell>
                  <TableCell>
                    {c.size}
                    {room && room.capacity < c.size && <span className="ml-2 text-xs text-destructive">exceeds room</span>}
                  </TableCell>
                  <TableCell>{c.classTeacherId ? lookups.teacherById.get(c.classTeacherId)?.name : '—'}</TableCell>
                  <TableCell>{room?.name ?? '—'}</TableCell>
                  <TableCell>{sessions.filter((s) => s.classId === c.id).length}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(c)} aria-label={`Edit ${classLabel(c)}`}>
                        <Pencil />
                      </Button>
                      <ConfirmButton
                        trigger={
                          <Button size="sm" variant="ghost" aria-label={`Delete ${classLabel(c)}`}>
                            <Trash2 />
                          </Button>
                        }
                        title={`Delete ${classLabel(c)}?`}
                        description={total > 0 ? `${total} lesson(s) belong to this class. Remove them first.` : 'This removes the class.'}
                        confirmLabel="Delete"
                        destructive
                        onConfirm={() => {
                          if (total > 0) return toast.error('Remove this class’s lessons first.')
                          dispatch({ type: 'class/delete', id: c.id })
                          toast.success('Class deleted.')
                        }}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
      {editing && <ClassDialog key={editing.id} schoolClass={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
