'use client'

import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useSchool } from '@/components/providers/school-store'
import { DAY_LABELS, type Day, type DisruptionKind } from '@/lib/types'

export interface DisruptionDraft {
  kind: DisruptionKind
  teacherId: string
  roomId: string
  day: Day
  periodIds: string[]
  reason: string
}

export function DisruptionForm({
  draft,
  onChange,
}: {
  draft: DisruptionDraft
  onChange: (draft: DisruptionDraft) => void
}) {
  const { state } = useSchool()
  const set = <K extends keyof DisruptionDraft>(key: K, value: DisruptionDraft[K]) => onChange({ ...draft, [key]: value })
  const togglePeriod = (id: string, checked: boolean) =>
    set(
      'periodIds',
      checked
        ? state.settings.periods.map((p) => p.id).filter((p) => p === id || draft.periodIds.includes(p))
        : draft.periodIds.filter((p) => p !== id),
    )

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="d-kind">Type</Label>
          <NativeSelect id="d-kind" value={draft.kind} onChange={(e) => set('kind', e.target.value as DisruptionKind)}>
            <NativeSelectOption value="teacher_absence">Teacher absence</NativeSelectOption>
            <NativeSelectOption value="room_unavailable">Room or lab unavailable</NativeSelectOption>
          </NativeSelect>
        </div>
        {draft.kind === 'teacher_absence' ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="d-teacher">Teacher</Label>
            <NativeSelect id="d-teacher" value={draft.teacherId} onChange={(e) => set('teacherId', e.target.value)}>
              <NativeSelectOption value="">Select a teacher</NativeSelectOption>
              {state.teachers.map((t) => (
                <NativeSelectOption key={t.id} value={t.id}>
                  {t.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Label htmlFor="d-room">Room</Label>
            <NativeSelect id="d-room" value={draft.roomId} onChange={(e) => set('roomId', e.target.value)}>
              <NativeSelectOption value="">Select a room</NativeSelectOption>
              {state.rooms.map((r) => (
                <NativeSelectOption key={r.id} value={r.id}>
                  {r.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
        <div className="flex flex-col gap-2">
          <Label htmlFor="d-day">Day</Label>
          <NativeSelect id="d-day" value={draft.day} onChange={(e) => set('day', e.target.value as Day)}>
            {state.settings.days.map((d) => (
              <NativeSelectOption key={d} value={d}>
                {DAY_LABELS[d]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="d-reason">Reason</Label>
          <Input
            id="d-reason"
            value={draft.reason}
            maxLength={120}
            onChange={(e) => set('reason', e.target.value)}
            placeholder="e.g. Sick leave"
          />
        </div>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">
          Periods <span className="font-normal text-muted-foreground">(none selected means the whole day)</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {state.settings.periods.map((p) => {
            const checked = draft.periodIds.includes(p.id)
            return (
              <label
                key={p.id}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
                  checked ? 'border-primary bg-secondary' : ''
                }`}
              >
                <Checkbox checked={checked} onCheckedChange={(v) => togglePeriod(p.id, v === true)} />
                {p.label}
              </label>
            )
          })}
        </div>
      </fieldset>
    </div>
  )
}
