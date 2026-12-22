'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import {
  Bell,
  Building2,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  History,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  Settings,
  Users,
} from 'lucide-react'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { useSchool } from '@/components/providers/school-store'
import { cn } from '@/lib/utils'

export const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/timetable', label: 'Timetable', icon: CalendarDays },
  { href: '/approvals', label: 'Approvals', icon: ClipboardCheck, badge: 'approvals' as const },
  { href: '/teachers', label: 'Teachers', icon: Users },
  { href: '/rooms', label: 'Rooms & Labs', icon: Building2 },
  { href: '/classes', label: 'Classes', icon: GraduationCap },
  { href: '/notifications', label: 'Notifications', icon: Bell, badge: 'notices' as const },
  { href: '/history', label: 'History', icon: History },
  { href: '/settings', label: 'Settings', icon: Settings },
]

function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname.startsWith(href)
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const { state } = useSchool()
  const counts = {
    approvals: state.changeRequests.filter((r) => r.status === 'pending').length,
    notices: state.notices.filter((n) => !n.read).length,
  }

  return (
    <div className="flex h-full flex-col gap-6 bg-sidebar px-4 py-6 text-sidebar-foreground">
      <Link href="/" onClick={onNavigate} className="flex items-center gap-3 px-2">
        <span className="flex size-9 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
          <LifeBuoy className="size-5" aria-hidden="true" />
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-base font-bold tracking-tight text-sidebar-accent-foreground">ClassRescue</span>
          <span className="text-xs text-sidebar-foreground/70">{state.settings.schoolName}</span>
        </span>
      </Link>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href)
          const count = item.badge ? counts[item.badge] : 0
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
              )}
            >
              <item.icon className={cn('size-4', active && 'text-sidebar-primary')} aria-hidden="true" />
              <span className="flex-1">{item.label}</span>
              {count > 0 && (
                <span className="rounded-full bg-sidebar-primary px-2 py-0.5 text-xs font-semibold text-sidebar-primary-foreground">
                  {count}
                  <span className="sr-only"> pending</span>
                </span>
              )}
            </Link>
          )
        })}
      </nav>
      <div className="rounded-lg border border-sidebar-border px-3 py-3 text-xs leading-relaxed text-sidebar-foreground/75">
        Academic year {state.settings.academicYear}. Data lives in this browser session; connect a database to persist it.
      </div>
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const current = NAV_ITEMS.find((item) => isActive(pathname, item.href))

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 lg:block">
        <SidebarNav />
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 border-none p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarNav onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-card/90 px-4 py-3 backdrop-blur lg:hidden">
          <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label="Open navigation">
            <Menu className="size-5" />
          </Button>
          <span className="font-semibold">{current?.label ?? 'ClassRescue'}</span>
        </header>
        <main className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  )
}
