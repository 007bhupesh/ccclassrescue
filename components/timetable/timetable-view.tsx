'use client'

import { useMemo, useState } from 'react'
import { AlertTriangle, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchool } from '@/components/providers/school-store'
import { PageHeader, Panel } from '@/components/shared/page-header'
import { SessionEditor } from './session-editor'
import { classLabel, shortClassLabel, uid } from '@/lib/school-utils'
import type { Day, Session } from '@/lib/types'
import { cn } from '@/lib/utils'

type Mode = 'class' | 'teacher' | 'room'

export function TimetableView() {
  const { state, lookups, conflicts } = useSchool()
  const [mode, setMode] = useState<Mode>('class')
  const [entity, setEntity] = useState<Record<Mode, string>>({
    class: state.classes[0]?.id ?? '',
    teacher: state.teachers[0]?.id ?? '',
    room: state.rooms[0]?.id ?? '',
  })
  const [editing, setEditing] = useState<Session | null>(null)

  const options =
    mode === 'class'
      ? state.classes.map((c) => ({ id: c.id, label: classLabel(c) }))
      : mode === 'teacher'
        ? state.teachers.map((t) => ({ id: t.id, label: t.name }))
        : state.rooms.map((r) => ({ id: r.id, label: r.name }))
  const currentId = options.some((o) => o.id === entity[mode]) ? entity[mode] : (options[0]?.id ?? '')

  const visible = useMemo(
    () =>
      state.sessions.filter((s) =>
        mode === 'class' ? s.classId === currentId : mode === 'teacher' ? s.teacherId === currentId : s.roomId === currentId,
      ),
    [state.sessions, mode, currentId],
  )
  const conflictBySession = useMemo(() => {
    const map = new Map<string, 'error' | 'warning'>()
    for (const c of conflicts)
      for (const id of c.sessionIds) if (map.get(id) !== 'error') map.set(id, c.severity)
    return map
  }, [conflicts])
  const visibleIds = new Set(visible.map((s) => s.id))
  const relevantConflicts = conflicts.filter((c) => c.sessionIds.some((id) => visibleIds.has(id)))

  const newSession = (day: Day, periodId: string): Session => ({
    id: uid('s'),
    classId: mode === 'class' ? currentId : (state.classes[0]?.id ?? ''),
    subjectId: '',
    teacherId: mode === 'teacher' ? currentId : '',
    roomId: mode === 'room' ? currentId : mode === 'class' ? (lookups.classById.get(currentId)?.homeRoomId ?? '') : '',
    day,
    periodId,
    status: 'scheduled',
    note: '',
  })

  return (
    <>
      <PageHeader
        title="Timetable"
        description="Weekly view by class, teacher or room. Select a lesson to propose an edit; empty slots let you add one."
        actions={
          <Button onClick={() => setEditing(newSession(state.settings.days[0], state.settings.periods[0].id))}>
            <Plus data-icon="inline-start" />
            Add lesson
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
          <TabsList>
            <TabsTrigger value="class">By class</TabsTrigger>
            <TabsTrigger value="teacher">By teacher</TabsTrigger>
            <TabsTrigger value="room">By room</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-col gap-1.5 sm:w-64">
          <Label htmlFor="tt-entity" className="sr-only">
            Select {mode}
          </Label>
          <NativeSelect
            id="tt-entity"
            value={currentId}
            onChange={(e) => setEntity((x) => ({ ...x, [mode]: e.target.value }))}
            className="w-full"
          >
            {options.map((o) => (
              <NativeSelectOption key={o.id} value={o.id}>
                {o.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <caption className="sr-only">Weekly timetable</caption>
          <thead>
            <tr className="border-b bg-muted/50">
              <th scope="col" className="w-28 p-2 text-left text-xs font-medium text-muted-foreground">
                Period
              </th>
              {state.settings.days.map((d) => (
                <th key={d} scope="col" className="p-2 text-left text-xs font-semibold">
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {state.settings.periods.map((p) => (
              <tr key={p.id} className="border-b last:border-0">
                <th scope="row" className="p-2 text-left align-top">
                  <span className="block text-xs font-semibold">{p.label}</span>
                  <span className="font-mono text-xs font-normal text-muted-foreground">{p.start}</span>
                </th>
                {state.settings.days.map((d) => {
                  const cell = visible.filter((s) => s.day === d && s.periodId === p.id)
                  return (
                    <td key={d} className="h-20 border-l p-1 align-top">
                      <div className="flex h-full flex-col gap-1">
                        {cell.map((s) => {
                          const severity = conflictBySession.get(s.id)
                          const cancelled = s.status === 'cancelled'
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setEditing(s)}
                              className={cn(
                                'flex flex-col rounded-md border px-2 py-1 text-left text-xs transition-colors hover:border-primary',
                                severity === 'error' && 'border-destructive/50 bg-destructive/10',
                                severity === 'warning' && 'border-warning/60 bg-warning/15',
                                !severity && 'bg-secondary/60',
                                cancelled && 'opacity-60',
                              )}
                            >
                              <span className={cn('font-semibold', cancelled && 'line-through')}>
                                {lookups.subjectById.get(s.subjectId)?.name ?? 'Unknown'}
                              </span>
                              <span className="truncate text-muted-foreground">
                                {mode !== 'class' && `${shortClassLabel(lookups.classById.get(s.classId))} · `}
                                {mode !== 'teacher' && `${lookups.teacherById.get(s.teacherId)?.name.split(' ')[0] ?? '?'}`}
                                {mode === 'teacher' && (lookups.roomById.get(s.roomId)?.name ?? '?')}
                                {mode === 'class' && ` · ${lookups.roomById.get(s.roomId)?.name ?? '?'}`}
                              </span>
                              {s.note && <span className="truncate text-muted-foreground italic">{s.note}</span>}
                              {severity && <span className="sr-only">Has a {severity}</span>}
                            </button>
                          )
                        })}
                        {cell.length === 0 && (
                          <button
                            type="button"
                            onClick={() => setEditing(newSession(d, p.id))}
                            className="flex flex-1 items-center justify-center rounded-md border border-dashed border-transparent text-muted-foreground opacity-0 transition hover:border-border hover:opacity-100 focus-visible:opacity-100"
                            aria-label={`Add lesson on ${d} ${p.label}`}
                          >
                            <Plus className="size-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Panel title="Clashes and warnings" description="Checked automatically against availability, capacity and qualifications.">
        {relevantConflicts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No issues in this timetable.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {relevantConflicts.map((c) => (
              <li key={c.id} className="flex items-start gap-2 text-sm">
                <AlertTriangle
                  className={cn('mt-0.5 size-4 shrink-0', c.severity === 'error' ? 'text-destructive' : 'text-warning-foreground')}
                  aria-hidden="true"
                />
                <span>
                  <span className="font-medium">{c.severity === 'error' ? 'Clash' : 'Warning'}:</span> {c.message}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {editing && (
        <SessionEditor key={editing.id} session={editing} open onOpenChange={(o) => !o && setEditing(null)} />
      )}
    </>
  )
}
