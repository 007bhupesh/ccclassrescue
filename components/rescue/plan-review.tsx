'use client'

import { AlertTriangle, Check, DoorOpen, UserRound, BookX } from 'lucide-react'
import { useSchool } from '@/components/providers/school-store'
import type { RescuePlan } from '@/lib/scheduling'
import type { Conflict, Suggestion } from '@/lib/types'
import { describeSession } from '@/lib/school-utils'
import { cn } from '@/lib/utils'

const KIND_ICON = { substitute_teacher: UserRound, change_room: DoorOpen, cancel: BookX }

export function PlanReview({
  plan,
  selected,
  onSelect,
  issues,
}: {
  plan: RescuePlan
  selected: Record<string, string>
  onSelect: (sessionId: string, suggestionId: string) => void
  issues: Conflict[]
}) {
  const { lookups } = useSchool()

  const label = (s: Suggestion) => {
    if (s.kind === 'substitute_teacher') return lookups.teacherById.get(s.teacherId ?? '')?.name ?? 'Substitute'
    if (s.kind === 'change_room') return lookups.roomById.get(s.roomId ?? '')?.name ?? 'Room'
    return 'Supervised study (cancel lesson)'
  }

  return (
    <div className="flex flex-col gap-4">
      {plan.affected.map((session) => {
        const options = plan.options[session.id] ?? []
        const sessionIssues = issues.filter((c) => c.sessionIds.includes(session.id))
        return (
          <fieldset key={session.id} className="flex flex-col gap-3 rounded-xl border p-4">
            <legend className="px-1 text-sm font-semibold">{describeSession(session, lookups)}</legend>
            <p className="text-xs text-muted-foreground">
              Currently {lookups.teacherById.get(session.teacherId)?.name} in {lookups.roomById.get(session.roomId)?.name}
            </p>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label={`Options for ${describeSession(session, lookups)}`}>
              {options.slice(0, 4).map((option, index) => {
                const Icon = KIND_ICON[option.kind]
                const active = selected[session.id] === option.id
                return (
                  <label
                    key={option.id}
                    className={cn(
                      'flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors',
                      active ? 'border-primary bg-secondary/60' : 'hover:bg-muted/60',
                    )}
                  >
                    <input
                      type="radio"
                      name={`opt-${session.id}`}
                      value={option.id}
                      checked={active}
                      onChange={() => onSelect(session.id, option.id)}
                      className="mt-1 accent-primary"
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Icon className="size-4 text-primary" aria-hidden="true" />
                        <span className="text-sm font-semibold">{label(option)}</span>
                        {index === 0 && option.kind !== 'cancel' && (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">
                            Best match
                          </span>
                        )}
                        <span className="ml-auto font-mono text-xs text-muted-foreground">score {option.score}</span>
                      </div>
                      <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                        {option.reasons.map((r) => (
                          <li key={r} className="flex items-start gap-1.5">
                            <Check className="mt-0.5 size-3 shrink-0 text-primary" aria-hidden="true" />
                            {r}
                          </li>
                        ))}
                        {option.warnings.map((w) => (
                          <li key={w} className="flex items-start gap-1.5 text-warning-foreground">
                            <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                            {w}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </label>
                )
              })}
            </div>
            {sessionIssues.length > 0 && (
              <ul className="flex flex-col gap-1 rounded-lg bg-destructive/10 p-3 text-xs text-destructive">
                {sessionIssues.map((c) => (
                  <li key={c.id}>{c.message}</li>
                ))}
              </ul>
            )}
          </fieldset>
        )
      })}
    </div>
  )
}
