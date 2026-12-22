'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Check, Copy, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchool } from '@/components/providers/school-store'
import { PageHeader, EmptyState } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'
import { formatDateTime } from '@/lib/school-utils'
import type { NoticeAudience } from '@/lib/types'
import { cn } from '@/lib/utils'

type Filter = 'all' | NoticeAudience

const AUDIENCE_TONE = { students: 'amber', teachers: 'green', all: 'gray' } as const

export function NotificationsView() {
  const { state, dispatch } = useSchool()
  const [filter, setFilter] = useState<Filter>('all')
  const list = state.notices.filter((n) => filter === 'all' || n.audience === filter)
  const unread = state.notices.filter((n) => !n.read).length

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Notice copied. Paste it into WhatsApp, SMS or email.')
    } catch {
      toast.error('Copy failed. Select the text manually.')
    }
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Notices are drafted automatically when a change is approved. Copy them to your messaging channel of choice."
        actions={
          <Button variant="outline" disabled={unread === 0} onClick={() => dispatch({ type: 'notice/readAll' })}>
            <Check data-icon="inline-start" />
            Mark all read
          </Button>
        }
      />
      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
        <TabsList>
          <TabsTrigger value="all">All ({state.notices.length})</TabsTrigger>
          <TabsTrigger value="students">Students</TabsTrigger>
          <TabsTrigger value="teachers">Teachers</TabsTrigger>
        </TabsList>
      </Tabs>
      {list.length === 0 ? (
        <EmptyState title="No notices yet" description="Approve a change request to generate student and teacher notices." />
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((n) => (
            <li
              key={n.id}
              className={cn('flex flex-col gap-2 rounded-xl border bg-card p-4', !n.read && 'border-primary/40')}
            >
              <div className="flex flex-wrap items-center gap-2">
                {!n.read && <span className="size-2 rounded-full bg-primary" aria-label="Unread" />}
                <h2 className="font-semibold">{n.title}</h2>
                <StatusBadge tone={AUDIENCE_TONE[n.audience]}>{n.audience}</StatusBadge>
                <span className="ml-auto text-xs text-muted-foreground">{formatDateTime(n.createdAt, state.settings.timeZone)}</span>
              </div>
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{n.body}</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => copy(`${n.title}\n\n${n.body}`)}>
                  <Copy data-icon="inline-start" />
                  Copy
                </Button>
                {!n.read && (
                  <Button size="sm" variant="ghost" onClick={() => dispatch({ type: 'notice/read', id: n.id })}>
                    Mark read
                  </Button>
                )}
                <Button size="sm" variant="ghost" aria-label="Delete notice" onClick={() => dispatch({ type: 'notice/delete', id: n.id })}>
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
