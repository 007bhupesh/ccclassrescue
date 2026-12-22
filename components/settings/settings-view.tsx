'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Plus, RotateCcw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useSchool } from '@/components/providers/school-store'
import { PageHeader, Panel } from '@/components/shared/page-header'
import { ConfirmButton } from '@/components/shared/confirm-button'
import { uid } from '@/lib/school-utils'
import { ALL_DAYS, DAY_LABELS, type Period, type SchoolSettings } from '@/lib/types'

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

function GeneralSettings() {
  const { state, dispatch } = useSchool()
  const [draft, setDraft] = useState(state.settings)
  const [error, setError] = useState('')

  const save = () => {
    if (!draft.schoolName.trim()) return setError('School name is required.')
    try {
      new Intl.DateTimeFormat('en', { timeZone: draft.timeZone.trim() })
    } catch {
      return setError('Enter a valid IANA time zone, e.g. Asia/Kolkata.')
    }
    if (draft.days.length === 0) return setError('Select at least one school day.')
    const max = Math.round(draft.maxSubstitutionsPerDay)
    if (!(max >= 0 && max <= 10)) return setError('Max substitutions per day must be 0-10.')
    setError('')
    const settings: Partial<SchoolSettings> = {
      schoolName: draft.schoolName.trim(),
      academicYear: draft.academicYear.trim(),
      timeZone: draft.timeZone.trim(),
      days: ALL_DAYS.filter((d) => draft.days.includes(d)),
      maxSubstitutionsPerDay: max,
      preferSameSubject: draft.preferSameSubject,
      enforceRoomCapacity: draft.enforceRoomCapacity,
      autoGenerateNotices: draft.autoGenerateNotices,
    }
    dispatch({ type: 'settings/update', settings })
    toast.success('Settings saved.')
  }

  const toggles: { key: 'preferSameSubject' | 'enforceRoomCapacity' | 'autoGenerateNotices'; label: string; hint: string }[] = [
    { key: 'preferSameSubject', label: 'Prefer same-subject substitutes', hint: 'Rank teachers of the same subject first.' },
    { key: 'enforceRoomCapacity', label: 'Enforce room capacity', hint: 'Treat over-capacity rooms as a clash, not a warning.' },
    { key: 'autoGenerateNotices', label: 'Auto-generate notices', hint: 'Draft student and teacher notices on approval.' },
  ]

  return (
    <Panel title="School" description="Basic details and scheduling rules.">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="st-name">School name</Label>
            <Input id="st-name" value={draft.schoolName} maxLength={80} onChange={(e) => setDraft({ ...draft, schoolName: e.target.value })} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="st-year">Academic year</Label>
            <Input id="st-year" value={draft.academicYear} maxLength={20} onChange={(e) => setDraft({ ...draft, academicYear: e.target.value })} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="st-tz">Time zone</Label>
            <Input id="st-tz" value={draft.timeZone} maxLength={64} onChange={(e) => setDraft({ ...draft, timeZone: e.target.value })} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="st-max">Max substitutions per teacher per day</Label>
            <Input
              id="st-max"
              type="number"
              min={0}
              max={10}
              value={draft.maxSubstitutionsPerDay}
              onChange={(e) => setDraft({ ...draft, maxSubstitutionsPerDay: Number(e.target.value) })}
            />
          </div>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">School days</legend>
          <div className="flex flex-wrap gap-2">
            {ALL_DAYS.map((d) => (
              <label key={d} className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm">
                <Checkbox
                  checked={draft.days.includes(d)}
                  onCheckedChange={(v) => setDraft({ ...draft, days: v ? [...draft.days, d] : draft.days.filter((x) => x !== d) })}
                />
                {DAY_LABELS[d]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col divide-y rounded-lg border">
          {toggles.map((t) => (
            <div key={t.key} className="flex items-center justify-between gap-3 p-3">
              <Label htmlFor={`st-${t.key}`} className="flex flex-col items-start gap-0.5">
                <span>{t.label}</span>
                <span className="text-xs font-normal text-muted-foreground">{t.hint}</span>
              </Label>
              <Switch id={`st-${t.key}`} checked={draft[t.key]} onCheckedChange={(v) => setDraft({ ...draft, [t.key]: v })} />
            </div>
          ))}
        </div>
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" className="self-start">
          Save settings
        </Button>
      </form>
    </Panel>
  )
}

function PeriodSettings() {
  const { state, dispatch } = useSchool()
  const [periods, setPeriods] = useState<Period[]>(state.settings.periods)
  const [error, setError] = useState('')
  const update = (id: string, patch: Partial<Period>) => setPeriods((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)))

  const save = () => {
    if (periods.length === 0) return setError('Keep at least one period.')
    for (const p of periods) {
      if (!p.label.trim()) return setError('Every period needs a label.')
      if (!TIME.test(p.start) || !TIME.test(p.end) || p.start >= p.end) return setError(`${p.label}: start must be before end (HH:MM).`)
    }
    const sorted = [...periods].sort((a, b) => a.start.localeCompare(b.start))
    for (let i = 1; i < sorted.length; i++)
      if (sorted[i].start < sorted[i - 1].end) return setError(`${sorted[i].label} overlaps ${sorted[i - 1].label}.`)
    const removed = state.settings.periods.filter((p) => !periods.some((x) => x.id === p.id))
    const inUse = removed.filter((p) => state.sessions.some((s) => s.periodId === p.id))
    if (inUse.length) return setError(`${inUse.map((p) => p.label).join(', ')} still has lessons. Move them first.`)
    setError('')
    dispatch({ type: 'settings/update', settings: { periods: sorted.map((p) => ({ ...p, label: p.label.trim() })) } })
    setPeriods(sorted)
    toast.success('Bell schedule saved.')
  }

  return (
    <Panel title="Bell schedule" description="Periods used across every timetable.">
      <div className="flex flex-col gap-2">
        {periods.map((p) => (
          <div key={p.id} className="flex items-center gap-2">
            <Input aria-label="Period label" value={p.label} maxLength={30} onChange={(e) => update(p.id, { label: e.target.value })} className="flex-1" />
            <Input aria-label={`${p.label} start`} type="time" value={p.start} onChange={(e) => update(p.id, { start: e.target.value })} className="w-32" />
            <Input aria-label={`${p.label} end`} type="time" value={p.end} onChange={(e) => update(p.id, { end: e.target.value })} className="w-32" />
            <Button variant="ghost" size="icon" aria-label={`Remove ${p.label}`} onClick={() => setPeriods((ps) => ps.filter((x) => x.id !== p.id))}>
              <Trash2 />
            </Button>
          </div>
        ))}
      </div>
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          variant="outline"
          onClick={() => setPeriods((ps) => [...ps, { id: uid('p'), label: `Period ${ps.length + 1}`, start: '15:00', end: '15:40' }])}
        >
          <Plus data-icon="inline-start" />
          Add period
        </Button>
        <Button onClick={save}>Save schedule</Button>
      </div>
    </Panel>
  )
}

function SubjectSettings() {
  const { state, dispatch } = useSchool()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [lab, setLab] = useState(false)

  const add = () => {
    const n = name.trim()
    const c = code.trim().toUpperCase()
    if (!n || !c) return toast.error('Enter a subject name and short code.')
    if (state.subjects.some((s) => s.name.toLowerCase() === n.toLowerCase() || s.code === c)) return toast.error('Subject already exists.')
    dispatch({ type: 'subject/save', subject: { id: uid('sub'), name: n, code: c, requiresLab: lab } })
    setName('')
    setCode('')
    setLab(false)
  }

  return (
    <Panel title="Subjects" description="Lab subjects can only be scheduled in a matching laboratory.">
      <ul className="flex flex-wrap gap-2">
        {state.subjects.map((s) => {
          const used = state.sessions.some((x) => x.subjectId === s.id)
          return (
            <li key={s.id} className="flex items-center gap-1 rounded-lg border py-1 pr-1 pl-3 text-sm">
              <span className="font-mono text-xs text-muted-foreground">{s.code}</span>
              <span>{s.name}</span>
              {s.requiresLab && <span className="text-xs text-primary">lab</span>}
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${s.name}`}
                disabled={used}
                title={used ? 'Used in the timetable' : undefined}
                onClick={() => dispatch({ type: 'subject/delete', id: s.id })}
              >
                <Trash2 />
              </Button>
            </li>
          )
        })}
      </ul>
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <Input aria-label="Subject name" placeholder="Subject name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="flex-1" />
        <Input aria-label="Subject code" placeholder="Code" value={code} maxLength={6} onChange={(e) => setCode(e.target.value)} className="sm:w-24" />
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={lab} onCheckedChange={(v) => setLab(v === true)} />
          Needs lab
        </label>
        <Button type="submit" variant="outline">
          <Plus data-icon="inline-start" />
          Add
        </Button>
      </form>
    </Panel>
  )
}

export function SettingsView() {
  const { dispatch } = useSchool()
  return (
    <>
      <PageHeader title="Settings" description="Configure the school, bell schedule and subjects." />
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="flex flex-col gap-6">
          <GeneralSettings />
          <SubjectSettings />
        </div>
        <div className="flex flex-col gap-6">
          <PeriodSettings />
          <Panel title="Demo data" description="Data lives in this browser session. Reset to restore the sample school.">
            <ConfirmButton
              trigger={
                <Button variant="outline" className="self-start">
                  <RotateCcw data-icon="inline-start" />
                  Reset sample data
                </Button>
              }
              title="Reset all data?"
              description="All teachers, rooms, timetable edits, requests and notices return to the sample school."
              confirmLabel="Reset"
              destructive
              onConfirm={() => {
                dispatch({ type: 'reset' })
                toast.success('Sample data restored. Reload the page to refresh settings forms.')
              }}
            />
          </Panel>
        </div>
      </div>
    </>
  )
}
