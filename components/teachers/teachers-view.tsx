'use client'

import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { LifeBuoy, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useSchool } from '@/components/providers/school-store'
import { PageHeader, EmptyState } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'
import { ConfirmButton } from '@/components/shared/confirm-button'
import { activeSessions, initials, splitList, uid } from '@/lib/school-utils'
import type { Teacher } from '@/lib/types'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function TeacherDialog({ teacher, onClose }: { teacher: Teacher; onClose: () => void }) {
  const { state, dispatch } = useSchool()
  const [draft, setDraft] = useState(teacher)
  const [quals, setQuals] = useState(teacher.qualifications.join(', '))
  const [error, setError] = useState('')
  const isNew = !state.teachers.some((t) => t.id === teacher.id)

  const save = () => {
    const name = draft.name.trim()
    if (name.length < 2) return setError('Enter the teacher’s full name.')
    if (draft.email && !EMAIL.test(draft.email.trim())) return setError('Enter a valid email address.')
    if (state.teachers.some((t) => t.id !== draft.id && t.name.toLowerCase() === name.toLowerCase()))
      return setError('A teacher with this name already exists.')
    if (draft.subjectIds.length === 0) return setError('Select at least one subject.')
    const max = Math.round(draft.maxPeriodsPerDay)
    if (!(max >= 1 && max <= state.settings.periods.length))
      return setError(`Max periods per day must be between 1 and ${state.settings.periods.length}.`)
    dispatch({
      type: 'teacher/save',
      teacher: { ...draft, name, email: draft.email.trim(), phone: draft.phone.trim(), maxPeriodsPerDay: max, qualifications: splitList(quals) },
    })
    toast.success(isNew ? 'Teacher added.' : 'Teacher updated.')
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isNew ? 'Add teacher' : `Edit ${teacher.name}`}</DialogTitle>
          <DialogDescription>Subjects and availability drive substitute suggestions.</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="t-name">Full name</Label>
              <Input id="t-name" value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-email">Email</Label>
              <Input id="t-email" type="email" value={draft.email} maxLength={120} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-phone">Phone</Label>
              <Input id="t-phone" type="tel" value={draft.phone} maxLength={20} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-max">Max periods per day</Label>
              <Input
                id="t-max"
                type="number"
                min={1}
                max={state.settings.periods.length}
                value={draft.maxPeriodsPerDay}
                onChange={(e) => setDraft({ ...draft, maxPeriodsPerDay: Number(e.target.value) })}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-status">Status</Label>
              <NativeSelect id="t-status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as Teacher['status'] })}>
                <NativeSelectOption value="active">Active</NativeSelectOption>
                <NativeSelectOption value="on_leave">On long leave</NativeSelectOption>
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="t-quals">Qualifications (comma separated)</Label>
              <Input id="t-quals" value={quals} maxLength={200} onChange={(e) => setQuals(e.target.value)} placeholder="M.Sc. Physics, B.Ed." />
            </div>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Subjects taught</legend>
            <div className="flex flex-wrap gap-2">
              {state.subjects.map((s) => {
                const checked = draft.subjectIds.includes(s.id)
                return (
                  <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1 text-sm">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(v) =>
                        setDraft({
                          ...draft,
                          subjectIds: v ? [...draft.subjectIds, s.id] : draft.subjectIds.filter((id) => id !== s.id),
                        })
                      }
                    />
                    {s.name}
                  </label>
                )
              })}
            </div>
          </fieldset>
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Save teacher</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function TeachersView() {
  const { state, dispatch, lookups } = useSchool()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Teacher | null>(null)
  const sessions = activeSessions(state.sessions)
  const list = state.teachers.filter((t) => t.name.toLowerCase().includes(query.trim().toLowerCase()))

  const blank = (): Teacher => ({
    id: uid('t'),
    name: '',
    email: '',
    phone: '',
    subjectIds: [],
    qualifications: [],
    maxPeriodsPerDay: Math.min(6, state.settings.periods.length),
    unavailableSlots: [],
    status: 'active',
  })

  return (
    <>
      <PageHeader
        title="Teachers"
        description={`${state.teachers.length} staff. Workload is counted from this week’s scheduled lessons.`}
        actions={
          <Button onClick={() => setEditing(blank())}>
            <Plus data-icon="inline-start" />
            Add teacher
          </Button>
        }
      />
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input aria-label="Search teachers" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name" className="pl-9" />
      </div>
      {list.length === 0 ? (
        <EmptyState title="No teachers found" description="Try a different name or add a new teacher." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((t) => {
            const count = sessions.filter((s) => s.teacherId === t.id).length
            const total = state.sessions.filter((s) => s.teacherId === t.id).length
            const load = Math.min(100, Math.round((count / (t.maxPeriodsPerDay * state.settings.days.length)) * 100))
            return (
              <article key={t.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                    {initials(t.name)}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <h2 className="truncate font-semibold">{t.name}</h2>
                    <p className="truncate text-xs text-muted-foreground">{t.email || 'No email'}</p>
                  </div>
                  <StatusBadge tone={t.status === 'active' ? 'green' : 'amber'}>{t.status === 'active' ? 'Active' : 'On leave'}</StatusBadge>
                </div>
                <div className="flex flex-wrap gap-1">
                  {t.subjectIds.map((id) => (
                    <span key={id} className="rounded-md bg-muted px-2 py-0.5 text-xs">
                      {lookups.subjectById.get(id)?.name}
                    </span>
                  ))}
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Weekly load</span>
                    <span>
                      {count} / {t.maxPeriodsPerDay * state.settings.days.length} periods
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="presentation">
                    <div className={`h-full rounded-full ${load > 85 ? 'bg-warning' : 'bg-primary'}`} style={{ width: `${load}%` }} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button nativeButton={false} size="sm" variant="outline" render={<Link href={`/rescue?q=${encodeURIComponent(`${t.name} is absent today`)}`} />}>
                    <LifeBuoy data-icon="inline-start" />
                    Report absence
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}>
                    <Pencil />
                  </Button>
                  <ConfirmButton
                    trigger={
                      <Button size="sm" variant="ghost" aria-label={`Delete ${t.name}`}>
                        <Trash2 />
                      </Button>
                    }
                    title={`Delete ${t.name}?`}
                    description={
                      total > 0
                        ? `${t.name} still has ${total} lesson(s). Reassign them in the timetable before deleting.`
                        : 'This removes the teacher from the school directory.'
                    }
                    confirmLabel="Delete"
                    destructive
                    onConfirm={() => {
                      if (total > 0) return toast.error('Reassign this teacher’s lessons first.')
                      dispatch({ type: 'teacher/delete', id: t.id })
                      toast.success('Teacher deleted.')
                    }}
                  />
                </div>
              </article>
            )
          })}
        </div>
      )}
      {editing && <TeacherDialog key={editing.id} teacher={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
