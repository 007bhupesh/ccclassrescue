import { NextResponse } from 'next/server'
import { parseDisruption, type ParserContext } from '@/lib/disruption-parser'
import { ALL_DAYS, type Day } from '@/lib/types'

const MAX_INPUT = 500
const MAX_ITEMS = 500

function isString(value: unknown, max = 200): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max
}

function readContext(raw: unknown): ParserContext | null {
  if (!raw || typeof raw !== 'object') return null
  const { teachers, rooms, settings } = raw as Record<string, unknown>
  if (!Array.isArray(teachers) || !Array.isArray(rooms) || !settings || typeof settings !== 'object') return null
  if (teachers.length > MAX_ITEMS || rooms.length > MAX_ITEMS) return null
  const s = settings as Record<string, unknown>
  if (!Array.isArray(s.days) || !Array.isArray(s.periods) || !isString(s.timeZone, 64)) return null

  const days = s.days.filter((d): d is Day => ALL_DAYS.includes(d as Day))
  const periods = s.periods
    .filter((p): p is { id: string; label: string; start: string; end: string } => {
      const v = p as Record<string, unknown>
      return isString(v?.id, 40) && isString(v?.label, 60) && isString(v?.start, 5) && isString(v?.end, 5)
    })
    .slice(0, 20)
  const cleanTeachers = teachers
    .filter((t) => isString((t as Record<string, unknown>)?.id, 80) && isString((t as Record<string, unknown>)?.name, 120))
    .map((t) => ({ id: (t as { id: string }).id, name: (t as { name: string }).name }))
  const cleanRooms = rooms
    .filter((r) => {
      const v = r as Record<string, unknown>
      return isString(v?.id, 80) && isString(v?.name, 120) && (v?.type === 'classroom' || v?.type === 'laboratory')
    })
    .map((r) => r as { id: string; name: string; type: 'classroom' | 'laboratory' })
    .map(({ id, name, type }) => ({ id, name, type }))

  try {
    new Intl.DateTimeFormat('en', { timeZone: s.timeZone as string })
  } catch {
    return null
  }

  return { teachers: cleanTeachers, rooms: cleanRooms, settings: { days, periods, timeZone: s.timeZone as string } }
}

/**
 * Turns a plain-language disruption report into structured fields.
 * Runs the rule-based parser so the app works without paid services; an AI model can be
 * added here later (server-side only, so keys never reach the browser) with the rule
 * parser kept as the fallback.
 */
export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }
  const { input, context } = (body ?? {}) as Record<string, unknown>
  if (typeof input !== 'string' || !input.trim() || input.length > MAX_INPUT) {
    return NextResponse.json({ error: `Describe the disruption in 1-${MAX_INPUT} characters.` }, { status: 400 })
  }
  const ctx = readContext(context)
  if (!ctx || ctx.settings.days.length === 0 || ctx.settings.periods.length === 0) {
    return NextResponse.json({ error: 'School context is missing or invalid.' }, { status: 400 })
  }

  const parsed = parseDisruption(input.trim(), ctx)
  return NextResponse.json({ parsed, engine: 'rules' as const })
}
