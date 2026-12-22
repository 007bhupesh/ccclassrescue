import { cn } from '@/lib/utils'

type Tone = 'green' | 'amber' | 'red' | 'gray' | 'outline'

const tones: Record<Tone, string> = {
  green: 'bg-secondary text-secondary-foreground',
  amber: 'bg-warning/20 text-warning-foreground',
  red: 'bg-destructive/10 text-destructive',
  gray: 'bg-muted text-muted-foreground',
  outline: 'border text-foreground',
}

export function StatusBadge({ tone = 'gray', children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium', tones[tone], className)}>
      {children}
    </span>
  )
}

export const REQUEST_TONE = { pending: 'amber', approved: 'green', rejected: 'red', undone: 'gray' } as const
export const DISRUPTION_TONE = { open: 'red', pending: 'amber', resolved: 'green', dismissed: 'gray' } as const
