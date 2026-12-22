'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowRight, ClipboardCheck, LifeBuoy, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useSchool } from '@/components/providers/school-store'
import { PageHeader, Panel, EmptyState } from '@/components/shared/page-header'
import { StatusBadge, DISRUPTION_TONE, REQUEST_TONE } from '@/components/shared/status-badge'
import { activeSessions, dayLabel, formatDateTime, getTodayDay, shortClassLabel } from '@/lib/school-utils'

export function DashboardView() {
  const { state, lookups, conflicts } = useSchool()
  const router = useRouter()
  const [draft, setDraft] = useState('')
  const today = getTodayDay(state.settings)

  const todaySessions = useMemo(
    () => activeSessions(state.sessions).filter((s) => s.day === today),
    [state.sessions, today],
  )
  const todayConflicts = conflicts.filter((c) => c.day === today)
  const errors = conflicts.filter((c) => c.severity === 'error')
  const openDisruptions = state.disruptions.filter((d) => d.status === 'open' || d.status === 'pending')
  const pending = state.changeRequests.filter((r) => r.status === 'pending')
  const flaggedSessionIds = new Set(todayConflicts.filter((c) => c.severity === 'error').flatMap((c) => c.sessionIds))
  const teachersToday = new Set(todaySessions.map((s) => s.teacherId)).size

  const stats = [
    { label: `Lessons on ${dayLabel(today)}`, value: todaySessions.length, hint: `${teachersToday} teachers teaching` },
    { label: 'Open disruptions', value: openDisruptions.length, hint: 'Absences and room closures', href: '/rescue', alert: openDisruptions.length > 0 },
    { label: 'Awaiting approval', value: pending.length, hint: 'Proposed timetable changes', href: '/approvals', alert: pending.length > 0 },
    { label: 'Timetable clashes', value: errors.length, hint: `${conflicts.length - errors.length} warnings`, href: '/timetable', alert: errors.length > 0 },
  ]

  const submitRescue = () => {
    if (!draft.trim()) return
    router.push(`/rescue?q=${encodeURIComponent(draft.trim())}`)
  }

  return (
    <>
      <PageHeader
        title={`Good day, ${state.settings.schoolName}`}
        description={`${dayLabel(today)} overview. Report a disruption and ClassRescue proposes cover that you approve before anything changes.`}
        actions={
          <>
            <Button nativeButton={false} variant="outline" render={<Link href="/timetable" />}>
              View timetable
            </Button>
            <Button nativeButton={false} render={<Link href="/rescue" />}>
              <LifeBuoy data-icon="inline-start" />
              Start a rescue
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => {
          const body = (
            <div className="flex h-full flex-col gap-1 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40">
              <span className="text-xs font-medium text-muted-foreground">{stat.label}</span>
              <span className={`text-3xl font-bold tracking-tight ${stat.alert ? 'text-destructive' : 'text-foreground'}`}>
                {stat.value}
              </span>
              <span className="text-xs text-muted-foreground">{stat.hint}</span>
            </div>
          )
          return stat.href ? (
            <Link key={stat.label} href={stat.href} className="rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50">
              {body}
            </Link>
          ) : (
            <div key={stat.label}>{body}</div>
          )
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="flex flex-col gap-6 xl:col-span-2">
          <section className="flex flex-col gap-3 rounded-xl bg-primary p-5 text-primary-foreground">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4" aria-hidden="true" />
              <h2 className="font-semibold">Quick rescue</h2>
            </div>
            <p className="text-sm leading-relaxed text-primary-foreground/85">
              Describe what happened in plain words, for example &ldquo;Rajesh Kumar is sick today&rdquo; or &ldquo;Room 101 unavailable
              periods 3-4 on Friday&rdquo;.
            </p>
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(e) => {
                e.preventDefault()
                submitRescue()
              }}
            >
              <label htmlFor="quick-rescue" className="sr-only">
                Describe the disruption
              </label>
              <Textarea
                id="quick-rescue"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                    e.preventDefault()
                    submitRescue()
                  }
                }}
                rows={2}
                placeholder="Who or what is unavailable, and when?"
                className="min-h-0 flex-1 border-primary-foreground/30 bg-card text-card-foreground"
              />
              <Button type="submit" variant="secondary" className="sm:self-stretch" disabled={!draft.trim()}>
                Analyse
                <ArrowRight data-icon="inline-end" />
              </Button>
            </form>
          </section>

          <Panel
            title={`${dayLabel(today)}'s schedule`}
            description="Lessons with clashes are highlighted."
            actions={
              <Button nativeButton={false} variant="ghost" size="sm" render={<Link href={`/timetable?day=${today}`} />}>
                Open in timetable
              </Button>
            }
          >
            <div className="flex flex-col divide-y">
              {state.settings.periods.map((period) => {
                const list = todaySessions.filter((s) => s.periodId === period.id)
                return (
                  <div key={period.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
                    <div className="flex w-32 shrink-0 flex-col">
                      <span className="text-sm font-semibold">{period.label}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {period.start}–{period.end}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-wrap gap-2">
                      {list.length === 0 && <span className="text-sm text-muted-foreground">No lessons</span>}
                      {list.map((s) => {
                        const flagged = flaggedSessionIds.has(s.id)
                        return (
                          <span
                            key={s.id}
                            className={`flex flex-col rounded-lg border px-2.5 py-1.5 text-xs ${
                              flagged ? 'border-destructive/40 bg-destructive/5' : 'bg-muted/50'
                            }`}
                          >
                            <span className="font-semibold">
                              {shortClassLabel(lookups.classById.get(s.classId))} · {lookups.subjectById.get(s.subjectId)?.code}
                            </span>
                            <span className="text-muted-foreground">
                              {lookups.teacherById.get(s.teacherId)?.name.split(' ')[0]} · {lookups.roomById.get(s.roomId)?.name}
                            </span>
                            {flagged && <span className="sr-only">Has a clash</span>}
                          </span>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          <Panel
            title="Open disruptions"
            actions={
              <Button nativeButton={false} variant="ghost" size="sm" render={<Link href="/rescue" />}>
                Report
              </Button>
            }
          >
            {openDisruptions.length === 0 ? (
              <EmptyState title="All clear" description="No absences or room closures are waiting for a plan." />
            ) : (
              <ul className="flex flex-col gap-3">
                {openDisruptions.map((d) => {
                  const subject =
                    d.kind === 'teacher_absence'
                      ? lookups.teacherById.get(d.teacherId ?? '')?.name
                      : lookups.roomById.get(d.roomId ?? '')?.name
                  return (
                    <li key={d.id} className="flex flex-col gap-2 rounded-lg border p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
                          <div className="flex flex-col">
                            <span className="text-sm font-semibold">{subject ?? 'Unknown'}</span>
                            <span className="text-xs text-muted-foreground">
                              {d.kind === 'teacher_absence' ? 'Absent' : 'Unavailable'} · {dayLabel(d.day)}
                              {d.periodIds.length ? ` · ${d.periodIds.length} period(s)` : ' · whole day'}
                            </span>
                          </div>
                        </div>
                        <StatusBadge tone={DISRUPTION_TONE[d.status]}>{d.status}</StatusBadge>
                      </div>
                      {d.reason && <p className="text-xs text-muted-foreground">{d.reason}</p>}
                      {d.status === 'open' && (
                        <Button nativeButton={false} size="sm" variant="outline" render={<Link href={`/rescue?disruption=${d.id}`} />}>
                          Plan cover
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>

          <Panel
            title="Recent change requests"
            actions={
              <Button nativeButton={false} variant="ghost" size="sm" render={<Link href="/approvals" />}>
                <ClipboardCheck data-icon="inline-start" />
                All
              </Button>
            }
          >
            {state.changeRequests.length === 0 ? (
              <EmptyState title="No requests yet" description="Approved and pending changes appear here." />
            ) : (
              <ul className="flex flex-col gap-2">
                {state.changeRequests.slice(0, 5).map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-medium">{r.title}</span>
                      <span className="text-xs text-muted-foreground">{formatDateTime(r.createdAt, state.settings.timeZone)}</span>
                    </div>
                    <StatusBadge tone={REQUEST_TONE[r.status]}>{r.status}</StatusBadge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  )
}
