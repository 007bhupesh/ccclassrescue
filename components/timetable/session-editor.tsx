'use client'

import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useSchool } from '@/components/providers/school-store'
import { validateChanges } from '@/lib/scheduling'
import { classLabel, describeSession, nowIso, shortClassLabel, uid } from '@/lib/school-utils'
import { DAY_LABELS, type ChangeRequest, type Day, type Session, type SessionChange } from '@/lib/types'

export function SessionEditor({
  session,
  open,
  onOpenChange,
}: {
  session: Session
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { state, dispatch, lookups } = useSchool()
  const existing = state.sessions.some((s) => s.id === session.id)
  const [draft, setDraft] = useState<Session>(session)
  const set = <K extends keyof Session>(key: K, value: Session[K]) => setDraft((d) => ({ ...d, [key]: value }))

  const qualified = state.teachers.filter((t) => t.subjectIds.includes(draft.subjectId))
  const otherTeachers = state.teachers.filter((t) => !t.subjectIds.includes(draft.subjectId))
  const changed = JSON.stringify(draft) !== JSON.stringify(session) || !existing
  const valid = !!draft.classId && !!draft.subjectId && !!draft.teacherId && !!draft.roomId

  const change: SessionChange = useMemo(
    () => ({
      sessionId: session.id,
      before: existing ? session : null,
      after: { ...draft, status: 'scheduled' },
      explanation: existing
        ? `${describeSession(session, lookups)}: updated to ${lookups.teacherById.get(draft.teacherId)?.name ?? '?'} in ${
            lookups.roomById.get(draft.roomId)?.name ?? '?'
          }, ${DAY_LABELS[draft.day]} ${lookups.periodById.get(draft.periodId)?.label ?? ''}.`
        : `New lesson: ${describeSession(draft, lookups)} with ${lookups.teacherById.get(draft.teacherId)?.name ?? '?'} in ${
            lookups.roomById.get(draft.roomId)?.name ?? '?'
          }.`,
    }),
    [draft, session, existing, lookups],
  )

  const issues = useMemo(() => (valid ? validateChanges(state, [change]) : []), [valid, state, change])
  const errors = issues.filter((i) => i.severity === 'error')

  const propose = (changes: SessionChange[], title: string) => {
    const request: ChangeRequest = {
      id: uid('cr'),
      title,
      summary: `Manual timetable edit for ${shortClassLabel(lookups.classById.get(session.classId))}.`,
      source: 'timetable',
      disruptionId: null,
      changes,
      status: 'pending',
      createdAt: nowIso(),
      decidedAt: null,
      decisionNote: '',
      undoneAt: null,
    }
    dispatch({ type: 'request/create', request })
    toast.success('Change sent to Approvals.')
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{existing ? 'Edit lesson' : 'Add lesson'}</DialogTitle>
          <DialogDescription>Edits are proposed as change requests and only apply after approval.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="s-class">Class</Label>
            <NativeSelect id="s-class" value={draft.classId} onChange={(e) => set('classId', e.target.value)} disabled={existing}>
              {state.classes.map((c) => (
                <NativeSelectOption key={c.id} value={c.id}>
                  {classLabel(c)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="s-subject">Subject</Label>
            <NativeSelect id="s-subject" value={draft.subjectId} onChange={(e) => set('subjectId', e.target.value)}>
              <NativeSelectOption value="">Select subject</NativeSelectOption>
              {state.subjects.map((s) => (
                <NativeSelectOption key={s.id} value={s.id}>
                  {s.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="s-teacher">Teacher</Label>
            <NativeSelect id="s-teacher" value={draft.teacherId} onChange={(e) => set('teacherId', e.target.value)}>
              <NativeSelectOption value="">Select teacher</NativeSelectOption>
              {qualified.length > 0 && (
                <optgroup label="Teaches this subject">
                  {qualified.map((t) => (
                    <NativeSelectOption key={t.id} value={t.id}>
                      {t.name}
                    </NativeSelectOption>
                  ))}
                </optgroup>
              )}
              <optgroup label="Other teachers">
                {otherTeachers.map((t) => (
                  <NativeSelectOption key={t.id} value={t.id}>
                    {t.name}
                  </NativeSelectOption>
                ))}
              </optgroup>
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="s-room">Room</Label>
            <NativeSelect id="s-room" value={draft.roomId} onChange={(e) => set('roomId', e.target.value)}>
              <NativeSelectOption value="">Select room</NativeSelectOption>
              {state.rooms.map((r) => (
                <NativeSelectOption key={r.id} value={r.id}>
                  {r.name} ({r.capacity})
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="s-day">Day</Label>
            <NativeSelect id="s-day" value={draft.day} onChange={(e) => set('day', e.target.value as Day)}>
              {state.settings.days.map((d) => (
                <NativeSelectOption key={d} value={d}>
                  {DAY_LABELS[d]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="s-period">Period</Label>
            <NativeSelect id="s-period" value={draft.periodId} onChange={(e) => set('periodId', e.target.value)}>
              {state.settings.periods.map((p) => (
                <NativeSelectOption key={p.id} value={p.id}>
                  {p.label} ({p.start})
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="s-note">Note</Label>
            <Input id="s-note" value={draft.note} maxLength={120} onChange={(e) => set('note', e.target.value)} />
          </div>
        </div>

        {issues.length > 0 && changed && (
          <ul className="flex flex-col gap-1 rounded-lg bg-muted p-3 text-xs" aria-live="polite">
            {issues.map((i) => (
              <li key={i.id} className={i.severity === 'error' ? 'text-destructive' : 'text-warning-foreground'}>
                {i.severity === 'error' ? 'Clash: ' : 'Warning: '}
                {i.message}
              </li>
            ))}
          </ul>
        )}

        <DialogFooter className="gap-2">
          {existing && session.status === 'scheduled' && (
            <Button
              variant="outline"
              onClick={() =>
                propose(
                  [
                    {
                      sessionId: session.id,
                      before: session,
                      after: { ...session, status: 'cancelled', note: draft.note || 'Cancelled' },
                      explanation: `${describeSession(session, lookups)}: cancelled.`,
                    },
                  ],
                  `Cancel ${describeSession(session, lookups)}`,
                )
              }
            >
              Propose cancel
            </Button>
          )}
          {existing && (
            <Button
              variant="outline"
              onClick={() =>
                propose(
                  [{ sessionId: session.id, before: session, after: null, explanation: `${describeSession(session, lookups)}: removed.` }],
                  `Remove ${describeSession(session, lookups)}`,
                )
              }
            >
              Propose removal
            </Button>
          )}
          <Button
            disabled={!valid || !changed || errors.length > 0}
            onClick={() => propose([change], existing ? `Edit ${describeSession(session, lookups)}` : `Add ${describeSession(draft, lookups)}`)}
          >
            {existing ? 'Propose change' : 'Propose lesson'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
