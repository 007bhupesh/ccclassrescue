'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Loader2, Sparkles, Wand2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useSchool } from '@/components/providers/school-store'
import { PageHeader, Panel, EmptyState } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'
import { DisruptionForm, type DisruptionDraft } from './disruption-form'
import { PlanReview } from './plan-review'
import { buildRescuePlan, suggestionToChange, validateChanges, type RescuePlan } from '@/lib/scheduling'
import { getTodayDay, nowIso, uid } from '@/lib/school-utils'
import type { ChangeRequest, Disruption, ParsedDisruption } from '@/lib/types'

const EXAMPLES = [
  'Rajesh Kumar is sick today',
  'Anita Sharma absent tomorrow periods 2-4',
  'Chemistry lab closed on Thursday afternoon due to a gas leak',
]

export function RescueView() {
  const { state, dispatch, lookups } = useSchool()
  const router = useRouter()
  const params = useSearchParams()
  const existing = state.disruptions.find((d) => d.id === params.get('disruption') && d.status === 'open')

  const [input, setInput] = useState(params.get('q') ?? existing?.description ?? '')
  const [parsing, setParsing] = useState(false)
  const [parsed, setParsed] = useState<ParsedDisruption | null>(null)
  const [draft, setDraft] = useState<DisruptionDraft>(() => ({
    kind: existing?.kind ?? 'teacher_absence',
    teacherId: existing?.teacherId ?? '',
    roomId: existing?.roomId ?? '',
    day: existing?.day ?? getTodayDay(state.settings),
    periodIds: existing?.periodIds ?? [],
    reason: existing?.reason ?? '',
  }))
  const [plan, setPlan] = useState<RescuePlan | null>(null)
  const [selected, setSelected] = useState<Record<string, string>>({})
  const [disruptionId] = useState(() => existing?.id ?? uid('d'))

  const draftValid = draft.kind === 'teacher_absence' ? !!draft.teacherId : !!draft.roomId

  const disruption: Disruption = useMemo(
    () => ({
      id: disruptionId,
      kind: draft.kind,
      teacherId: draft.kind === 'teacher_absence' ? draft.teacherId : null,
      roomId: draft.kind === 'room_unavailable' ? draft.roomId : null,
      day: draft.day,
      periodIds: draft.periodIds,
      reason: draft.reason.trim(),
      description: input.trim(),
      source: parsed ? 'assistant' : 'manual',
      status: 'open',
      createdAt: existing?.createdAt ?? nowIso(),
    }),
    [disruptionId, draft, input, parsed, existing?.createdAt],
  )

  const changes = useMemo(() => {
    if (!plan) return []
    return plan.affected.flatMap((session) => {
      const option = plan.options[session.id]?.find((o) => o.id === selected[session.id])
      return option ? [suggestionToChange(state, session, option, disruption)] : []
    })
  }, [plan, selected, state, disruption])

  const issues = useMemo(() => {
    if (!plan) return []
    const others = state.disruptions.filter((d) => d.id !== disruption.id)
    return validateChanges({ ...state, disruptions: others }, changes, [disruption]).filter((c) => c.severity === 'error')
  }, [plan, state, changes, disruption])

  const analyse = async () => {
    if (!input.trim()) return
    setParsing(true)
    try {
      const res = await fetch('/api/assistant/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input,
          context: {
            teachers: state.teachers.map(({ id, name }) => ({ id, name })),
            rooms: state.rooms.map(({ id, name, type }) => ({ id, name, type })),
            settings: { days: state.settings.days, periods: state.settings.periods, timeZone: state.settings.timeZone },
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Could not analyse the message.')
      const result = data.parsed as ParsedDisruption
      setParsed(result)
      setPlan(null)
      setDraft((d) => ({
        kind: result.kind ?? d.kind,
        teacherId: result.teacherId ?? (result.kind === 'teacher_absence' ? '' : d.teacherId),
        roomId: result.roomId ?? (result.kind === 'room_unavailable' ? '' : d.roomId),
        day: result.day ?? d.day,
        periodIds: result.periodIds,
        reason: result.reason || d.reason,
      }))
      if (!result.kind || (!result.teacherId && !result.roomId)) {
        toast.warning('Some details are missing. Complete the form below.')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not analyse the message.')
    } finally {
      setParsing(false)
    }
  }

  const findCover = () => {
    if (!draftValid) {
      toast.error(draft.kind === 'teacher_absence' ? 'Choose the absent teacher.' : 'Choose the unavailable room.')
      return
    }
    const others = state.disruptions.filter((d) => d.id !== disruption.id)
    const result = buildRescuePlan({ ...state, disruptions: [...others, disruption] }, disruption)
    setPlan(result)
    setSelected(result.selected)
    if (result.affected.length === 0) toast.info('No scheduled lessons are affected by this disruption.')
  }

  const submit = () => {
    if (!plan || changes.length === 0) return
    if (issues.length > 0) {
      toast.error('Resolve the highlighted clashes before submitting.')
      return
    }
    const who =
      draft.kind === 'teacher_absence'
        ? lookups.teacherById.get(draft.teacherId)?.name
        : lookups.roomById.get(draft.roomId)?.name
    const request: ChangeRequest = {
      id: uid('cr'),
      title: `${draft.kind === 'teacher_absence' ? 'Cover for' : 'Relocate from'} ${who} (${draft.day})`,
      summary: `${changes.length} lesson(s) affected${draft.reason ? ` — ${draft.reason}` : ''}.`,
      source: 'rescue',
      disruptionId: disruption.id,
      changes,
      status: 'pending',
      createdAt: nowIso(),
      decidedAt: null,
      decisionNote: '',
      undoneAt: null,
    }
    dispatch({ type: 'request/create', request, disruption })
    toast.success('Plan sent for approval. Nothing changes until it is approved.')
    router.push('/approvals')
  }

  const saveWithoutPlan = () => {
    if (!draftValid) return
    dispatch({ type: 'disruption/save', disruption })
    toast.success('Disruption logged. You can plan cover from the dashboard.')
    router.push('/')
  }

  return (
    <>
      <PageHeader
        title="Smart Rescue Assistant"
        description="Describe a disruption, check the detected details, then pick from rule-based cover options. The plan goes to Approvals before the timetable changes."
      />

      <div className="grid gap-6 xl:grid-cols-5">
        <div className="flex flex-col gap-6 xl:col-span-2">
          <Panel title="1. What happened?" description="Plain language works. Rules run on the server, no AI key needed.">
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                analyse()
              }}
            >
              <label htmlFor="rescue-input" className="sr-only">
                Disruption description
              </label>
              <Textarea
                id="rescue-input"
                value={input}
                maxLength={500}
                rows={3}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                    e.preventDefault()
                    analyse()
                  }
                }}
                placeholder="e.g. Priya Nair off on Monday morning for training"
              />
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => setInput(example)}
                    className="rounded-full border px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                  >
                    {example}
                  </button>
                ))}
              </div>
              <Button type="submit" disabled={parsing || !input.trim()} className="self-start">
                {parsing ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Sparkles data-icon="inline-start" />}
                Analyse message
              </Button>
            </form>
            {parsed && (
              <div className="flex flex-col gap-1 rounded-lg bg-muted p-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">Detected</span>
                  <StatusBadge tone={parsed.confidence >= 0.8 ? 'green' : 'amber'}>
                    {Math.round(parsed.confidence * 100)}% confidence
                  </StatusBadge>
                </div>
                {parsed.notes.map((n) => (
                  <p key={n} className="text-muted-foreground">
                    {n}
                  </p>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="2. Confirm details" description="Correct anything the assistant got wrong.">
            <DisruptionForm
              draft={draft}
              onChange={(next) => {
                setDraft(next)
                setPlan(null)
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button onClick={findCover} disabled={!draftValid}>
                <Wand2 data-icon="inline-start" />
                Find replacements
              </Button>
              <Button variant="outline" onClick={saveWithoutPlan} disabled={!draftValid}>
                Log only
              </Button>
            </div>
          </Panel>
        </div>

        <div className="xl:col-span-3">
          <Panel
            title="3. Review the plan"
            description="Options are ranked by subject fit, free periods, workload and room suitability."
            actions={
              plan && plan.affected.length > 0 ? (
                <Button onClick={submit} disabled={issues.length > 0}>
                  Send for approval
                </Button>
              ) : null
            }
          >
            {!plan ? (
              <EmptyState
                title="No plan yet"
                description="Confirm the disruption details and select “Find replacements” to see ranked options for each affected lesson."
              />
            ) : plan.affected.length === 0 ? (
              <EmptyState title="Nothing to cover" description="No scheduled lessons fall inside this disruption." />
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  {plan.affected.length} affected lesson(s).{' '}
                  {issues.length > 0 ? (
                    <span className="text-destructive">{issues.length} clash(es) in the current selection.</span>
                  ) : (
                    'Selection is clash-free.'
                  )}
                </p>
                <PlanReview
                  plan={plan}
                  selected={selected}
                  onSelect={(sessionId, id) => setSelected((s) => ({ ...s, [sessionId]: id }))}
                  issues={issues}
                />
              </>
            )}
          </Panel>
        </div>
      </div>
    </>
  )
}
