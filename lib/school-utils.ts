import type { Day, SchoolClass, SchoolSettings, SchoolState, Session } from './types'
import { ALL_DAYS, DAY_LABELS } from './types'

export function slotKey(day: Day, periodId: string) {
  return `${day}:${periodId}`
}

let counter = 0
export function uid(prefix: string) {
  counter += 1
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefix}_${random}${counter.toString(36)}`
}

export function nowIso() {
  return new Date().toISOString()
}

export function classLabel(schoolClass: Pick<SchoolClass, 'grade' | 'section'> | undefined | null) {
  if (!schoolClass) return 'Unknown class'
  return `Grade ${schoolClass.grade}-${schoolClass.section}`
}

export function shortClassLabel(schoolClass: Pick<SchoolClass, 'grade' | 'section'> | undefined | null) {
  if (!schoolClass) return '?'
  return `${schoolClass.grade}-${schoolClass.section}`
}

export function dayLabel(day: Day) {
  return DAY_LABELS[day]
}

export function getTodayDay(settings: SchoolSettings, date = new Date()): Day {
  const weekday = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: settings.timeZone,
  }).format(date) as string
  const match = ALL_DAYS.find((d) => d === weekday)
  if (match && settings.days.includes(match)) return match
  return settings.days[0] ?? 'Mon'
}

export function getNextDay(settings: SchoolSettings, day: Day): Day {
  const index = settings.days.indexOf(day)
  if (index === -1) return settings.days[0] ?? 'Mon'
  return settings.days[(index + 1) % settings.days.length]
}

export function formatDateTime(iso: string, timeZone: string) {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone,
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function createLookups(state: SchoolState) {
  const teacherById = new Map(state.teachers.map((t) => [t.id, t]))
  const roomById = new Map(state.rooms.map((r) => [r.id, r]))
  const classById = new Map(state.classes.map((c) => [c.id, c]))
  const subjectById = new Map(state.subjects.map((s) => [s.id, s]))
  const periodById = new Map(state.settings.periods.map((p) => [p.id, p]))
  return { teacherById, roomById, classById, subjectById, periodById }
}

export type Lookups = ReturnType<typeof createLookups>

export function describeSession(session: Session, lookups: Lookups) {
  const subject = lookups.subjectById.get(session.subjectId)?.name ?? 'Unknown subject'
  const schoolClass = shortClassLabel(lookups.classById.get(session.classId))
  const period = lookups.periodById.get(session.periodId)?.label ?? session.periodId
  return `${schoolClass} ${subject}, ${dayLabel(session.day)} ${period}`
}

export function splitList(value: string) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function initials(name: string) {
  return name
    .replace(/^(mr|mrs|ms|dr)\.?\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function activeSessions(sessions: Session[]) {
  return sessions.filter((s) => s.status === 'scheduled')
}
