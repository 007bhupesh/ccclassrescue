'use client'

import { toast } from 'sonner'
import { Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSchool } from '@/components/providers/school-store'
import { PageHeader, EmptyState } from '@/components/shared/page-header'
import { StatusBadge, REQUEST_TONE, DISRUPTION_TONE } from '@/components/shared/status-badge'
import { ConfirmButton } from '@/components/shared/confirm-button'
import { findStaleChanges, reverseChanges } from '@/lib/scheduling'
import { dayLabel, formatDateTime } from '@/lib/school-utils'

export function HistoryView() {
  const { state, dispatch, lookups } = useSchool()
  const decided = state.changeRequests.filter((r) => r.status !== 'pending')

  type Entry = { at: string; key: string; node: React.ReactNode }
  const entries: Entry[] = [
    ...decided.map((r) => {
      const undoable = r.status === 'approved' && findStaleChanges(state, reverseChanges(r.changes)).length === 0
      return {
        at: r.undoneAt ?? r.decidedAt ?? r.createdAt,
        key: r.id,
        node: (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{r.title}</span>
              <StatusBadge tone={REQUEST_TONE[r.status]}>{r.status}</StatusBadge>
            </div>
            <ul className="flex flex-col gap-0.5 text-sm text-muted-foreground">
              {r.changes.map((c) => (
                <li key={c.sessionId}>{c.explanation}</li>
              ))}
            </ul>
            {r.decisionNote && <p className="text-xs italic text-muted-foreground">“{r.decisionNote}”</p>}
            {r.status === 'approved' && (
              <ConfirmButton
                trigger={
                  <Button size="sm" variant="outline" className="self-start" disabled={!undoable}>
                    <Undo2 data-icon="inline-start" />
                    Undo change
                  </Button>
                }
                title="Undo this change?"
                description="The affected lessons return to their previous teacher, room and time. A notice is added for everyone."
                confirmLabel="Undo"
                onConfirm={() => {
                  dispatch({ type: 'request/undo', id: r.id })
                  toast.success('Change undone.')
                }}
              />
            )}
            {r.status === 'approved' && !undoable && (
              <p className="text-xs text-muted-foreground">These lessons were edited again later, so this change can no longer be undone.</p>
            )}
          </div>
        ),
      }
    }),
    ...state.disruptions.map((d) => ({
      at: d.createdAt,
      key: d.id,
      node: (
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">
              {d.kind === 'teacher_absence'
                ? `${lookups.teacherById.get(d.teacherId ?? '')?.name ?? 'Teacher'} reported absent`
                : `${lookups.roomById.get(d.roomId ?? '')?.name ?? 'Room'} reported unavailable`}
            </span>
            <StatusBadge tone={DISRUPTION_TONE[d.status]}>{d.status}</StatusBadge>
          </div>
          <p className="text-sm text-muted-foreground">
            {dayLabel(d.day)} · {d.periodIds.length ? `${d.periodIds.length} period(s)` : 'whole day'}
            {d.reason && ` · ${d.reason}`}
          </p>
        </div>
      ),
    })),
  ].sort((a, b) => b.at.localeCompare(a.at))

  return (
    <>
      <PageHeader title="History" description="Audit trail of disruptions and decided changes. Approved changes can be undone." />
      {entries.length === 0 ? (
        <EmptyState title="No history yet" description="Disruptions and decisions will be recorded here." />
      ) : (
        <ol className="flex flex-col gap-0 border-l-2 border-border pl-6">
          {entries.map((e) => (
            <li key={e.key} className="relative flex flex-col gap-1 pb-6">
              <span className="absolute top-1.5 -left-[31px] size-3 rounded-full border-2 border-card bg-primary" aria-hidden="true" />
              <time className="text-xs font-medium text-muted-foreground" dateTime={e.at}>
                {formatDateTime(e.at, state.settings.timeZone)}
              </time>
              <div className="rounded-xl border bg-card p-4">{e.node}</div>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
