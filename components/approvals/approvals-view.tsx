'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { ArrowRight, Check, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchool } from '@/components/providers/school-store'
import { PageHeader, Panel, EmptyState } from '@/components/shared/page-header'
import { StatusBadge, REQUEST_TONE } from '@/components/shared/status-badge'
import { findStaleChanges, validateChanges } from '@/lib/scheduling'
import { formatDateTime } from '@/lib/school-utils'
import type { ChangeRequest, ChangeRequestStatus, Session } from '@/lib/types'

type Filter = 'pending' | 'decided' | 'all'

function SessionSummary({ session }: { session: Session | null }) {
  const { lookups } = useSchool()
  if (!session) return <span className="text-muted-foreground">None</span>
  if (session.status === 'cancelled') return <span className="font-medium text-warning-foreground">Supervised study</span>
  return (
    <span className="flex flex-col">
      <span className="font-medium">{lookups.teacherById.get(session.teacherId)?.name ?? 'Unknown teacher'}</span>
      <span className="text-muted-foreground">{lookups.roomById.get(session.roomId)?.name ?? 'Unknown room'}</span>
    </span>
  )
}

function RequestCard({ request }: { request: ChangeRequest }) {
  const { state, dispatch } = useSchool()
  const [note, setNote] = useState('')
  const pending = request.status === 'pending'
  const stale = pending ? findStaleChanges(state, request.changes) : []
  const clashes = pending ? validateChanges(state, request.changes).filter((c) => c.severity === 'error') : []
  const blocked = stale.length > 0 || clashes.length > 0

  const approve = () => {
    if (blocked) return
    dispatch({ type: 'request/approve', id: request.id, note: note.trim() })
    toast.success(
      state.settings.autoGenerateNotices ? 'Approved. Timetable updated and notices generated.' : 'Approved. Timetable updated.',
    )
  }
  const reject = () => {
    dispatch({ type: 'request/reject', id: request.id, note: note.trim() })
    toast('Request rejected. The disruption is open again.')
  }

  return (
    <Panel
      title={request.title}
      description={`${request.summary} Submitted ${formatDateTime(request.createdAt, state.settings.timeZone)}.`}
      actions={<StatusBadge tone={REQUEST_TONE[request.status]}>{request.status}</StatusBadge>}
    >
      <ul className="flex flex-col divide-y rounded-lg border">
        {request.changes.map((change) => (
          <li key={change.sessionId} className="flex flex-col gap-2 p-3 text-sm md:flex-row md:items-center">
            <p className="flex-1 leading-relaxed">{change.explanation}</p>
            <div className="flex items-center gap-3 text-xs">
              <SessionSummary session={change.before} />
              <ArrowRight className="size-4 shrink-0 text-primary" aria-label="changes to" />
              <SessionSummary session={change.after} />
            </div>
          </li>
        ))}
      </ul>

      {pending && blocked && (
        <div className="flex flex-col gap-1 rounded-lg bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          <p className="font-semibold">This request cannot be approved as is.</p>
          {stale.length > 0 && <p>{stale.length} lesson(s) changed since the plan was made. Reject it and create a new plan.</p>}
          {clashes.map((c) => (
            <p key={c.id}>{c.message}</p>
          ))}
        </div>
      )}

      {pending ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label htmlFor={`note-${request.id}`} className="sr-only">
            Decision note
          </label>
          <Input
            id={`note-${request.id}`}
            value={note}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note for the record"
            className="flex-1"
          />
          <div className="flex gap-2">
            <Button variant="outline" onClick={reject}>
              <X data-icon="inline-start" />
              Reject
            </Button>
            <Button onClick={approve} disabled={blocked}>
              <Check data-icon="inline-start" />
              Approve & apply
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {request.status === 'undone' ? 'Undone' : 'Decided'}{' '}
          {formatDateTime((request.undoneAt ?? request.decidedAt) || request.createdAt, state.settings.timeZone)}
          {request.decisionNote && ` · “${request.decisionNote}”`}
        </p>
      )}
    </Panel>
  )
}

export function ApprovalsView() {
  const { state } = useSchool()
  const [filter, setFilter] = useState<Filter>('pending')
  const match = (s: ChangeRequestStatus) => (filter === 'all' ? true : filter === 'pending' ? s === 'pending' : s !== 'pending')
  const list = state.changeRequests.filter((r) => match(r.status))
  const pendingCount = state.changeRequests.filter((r) => r.status === 'pending').length

  return (
    <>
      <PageHeader
        title="Change Approval"
        description="Every timetable change waits here. Approval re-checks for clashes and stale data before anything is applied."
      />
      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
        <TabsList>
          <TabsTrigger value="pending">Pending ({pendingCount})</TabsTrigger>
          <TabsTrigger value="decided">Decided</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>
      {list.length === 0 ? (
        <EmptyState
          title={filter === 'pending' ? 'Nothing waiting for approval' : 'No requests here'}
          description="Plans created in the Rescue Assistant or Timetable editor appear here."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {list.map((r) => (
            <RequestCard key={r.id} request={r} />
          ))}
        </div>
      )}
    </>
  )
}
