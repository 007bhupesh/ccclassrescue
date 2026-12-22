import type { Day, ParsedDisruption, Period, Room, SchoolSettings, Teacher } from './types'
import { ALL_DAYS, DAY_LABELS } from './types'
import { getNextDay, getTodayDay } from './school-utils'

export interface ParserContext {
  teachers: Pick<Teacher, 'id' | 'name'>[]
  rooms: Pick<Room, 'id' | 'name' | 'type'>[]
  settings: Pick<SchoolSettings, 'days' | 'periods' | 'timeZone'>
  now?: Date
}

const ABSENCE_WORDS = /\b(absent|sick|ill|leave|off|away|not (coming|available|in)|unwell|fever|training|workshop|meeting|unavailable|can't come|cannot come|out)\b/
const ROOM_WORDS = /\b(closed|unavailable|maintenance|repair|leak|broken|flood|out of (order|service)|booked|occupied|locked|not available|cleaning)\b/
const ORDINALS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
}

function escape(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function contains(text: string, phrase: string) {
  return new RegExp(`(^|[^a-z0-9])${escape(phrase)}([^a-z0-9]|$)`).test(text)
}

function matchTeacher(text: string, teachers: ParserContext['teachers']) {
  let best: { id: string; score: number } | null = null
  for (const t of teachers) {
    const full = t.name.toLowerCase()
    const parts = full.split(/\s+/)
    const last = parts[parts.length - 1]
    const first = parts[0]
    let score = 0
    if (contains(text, full)) score = 3
    else if (new RegExp(`\\b(mr|mrs|ms|miss|dr|sir|madam)\\.?\\s+${escape(last)}\\b`).test(text)) score = 2.5
    else if (contains(text, last)) score = 2
    else if (contains(text, first)) score = 1
    if (score > 0 && (!best || score > best.score)) best = { id: t.id, score }
  }
  return best
}

function roomAliases(name: string) {
  const lower = name.toLowerCase()
  const aliases = [lower]
  const number = lower.match(/\d+/)
  if (number) aliases.push(`room ${number[0]}`, `rm ${number[0]}`, `classroom ${number[0]}`)
  if (lower.endsWith(' lab')) {
    const head = lower.replace(/ lab$/, '')
    aliases.push(`${head} laboratory`, `${head.slice(0, 4)} lab`, `${head} room`)
  }
  if (lower.includes('hall')) aliases.push('hall')
  return aliases
}

function matchRoom(text: string, rooms: ParserContext['rooms']) {
  let best: { id: string; score: number } | null = null
  for (const r of rooms) {
    const aliases = roomAliases(r.name)
    const score = aliases.reduce((acc, alias, index) => (contains(text, alias) ? Math.max(acc, index === 0 ? 3 : 2) : acc), 0)
    if (score > 0 && (!best || score > best.score)) best = { id: r.id, score }
  }
  return best
}

function matchDay(text: string, ctx: ParserContext): { day: Day | null; note?: string } {
  const now = ctx.now ?? new Date()
  const today = getTodayDay(ctx.settings as SchoolSettings, now)
  if (/\btomorrow\b/.test(text)) return { day: getNextDay(ctx.settings as SchoolSettings, today), note: 'Interpreted "tomorrow" as the next school day.' }
  if (/\b(today|this morning|this afternoon|now|right now)\b/.test(text)) return { day: today }
  for (const day of ALL_DAYS) {
    const full = DAY_LABELS[day].toLowerCase()
    if (new RegExp(`\\b(${full}|${day.toLowerCase()})\\b`).test(text)) return { day }
  }
  return { day: null }
}

function periodIdsFromNumbers(numbers: number[], periods: Period[]) {
  return numbers.map((n) => periods[n - 1]?.id).filter((id): id is string => Boolean(id))
}

function matchPeriods(text: string, periods: Period[]): { ids: string[]; note?: string } {
  if (/\b(all day|whole day|full day|entire day)\b/.test(text)) return { ids: [] }

  const range = text.match(/\b(?:periods?|p)\s*(\d+)\s*(?:-|–|to|through)\s*(?:p\s*)?(\d+)/)
  if (range) {
    const from = Number(range[1])
    const to = Number(range[2])
    const numbers = Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => Math.min(from, to) + i)
    return { ids: periodIdsFromNumbers(numbers, periods) }
  }

  const list = text.match(/\bperiods?\s+((?:\d+\s*(?:,|and|&)?\s*)+)/)
  if (list) {
    const numbers = (list[1].match(/\d+/g) ?? []).map(Number)
    return { ids: periodIdsFromNumbers(numbers, periods) }
  }

  const shorthand = [...text.matchAll(/\bp(\d+)\b/g)].map((m) => Number(m[1]))
  if (shorthand.length) return { ids: periodIdsFromNumbers(shorthand, periods) }

  const ordinal = [...text.matchAll(/\b(\d+)(?:st|nd|rd|th)\s+period/g)].map((m) => Number(m[1]))
  const wordOrdinal = Object.entries(ORDINALS)
    .filter(([word]) => new RegExp(`\\b${word}\\s+period`).test(text))
    .map(([, n]) => n)
  if (ordinal.length || wordOrdinal.length) {
    return { ids: periodIdsFromNumbers([...ordinal, ...wordOrdinal], periods) }
  }

  if (/\b(last period)\b/.test(text) && periods.length) return { ids: [periods[periods.length - 1].id] }

  const afterMatch = text.match(/\bafter\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/)
  const isAfternoon = /\b(afternoon|after lunch|post lunch)\b/.test(text)
  const isMorning = /\b(morning|before lunch)\b/.test(text)
  if (afterMatch || isAfternoon || isMorning) {
    let cutoff = 12 * 60
    if (afterMatch) {
      let hour = Number(afterMatch[1])
      if (afterMatch[3] === 'pm' && hour < 12) hour += 12
      if (!afterMatch[3] && hour < 7) hour += 12
      cutoff = hour * 60 + Number(afterMatch[2] ?? 0)
    }
    const toMinutes = (time: string) => {
      const [h, m] = time.split(':').map(Number)
      return h * 60 + m
    }
    const ids = periods
      .filter((p) => (isMorning && !afterMatch ? toMinutes(p.end) <= cutoff : toMinutes(p.start) >= cutoff))
      .map((p) => p.id)
    return { ids, note: `Interpreted the time as ${ids.length} period(s).` }
  }

  return { ids: [] }
}

function matchReason(original: string, text: string) {
  const explicit = original.match(/\b(?:because(?: of)?|due to|for|reason:?)\s+([^.,;]+)/i)
  if (explicit && !/^(period|the day|today|tomorrow)/i.test(explicit[1].trim())) {
    const value = explicit[1].trim()
    return value.charAt(0).toUpperCase() + value.slice(1)
  }
  const map: Array<[RegExp, string]> = [
    [/\b(sick|ill|unwell|fever|flu|medical)\b/, 'Sick leave'],
    [/\b(training|workshop|seminar|conference)\b/, 'Professional training'],
    [/\b(meeting)\b/, 'Meeting'],
    [/\b(maintenance|repair|broken|leak|flood)\b/, 'Maintenance'],
    [/\b(exam|examination|test)\b/, 'Examination'],
    [/\b(event|function|assembly)\b/, 'School event'],
    [/\b(personal|family|emergency)\b/, 'Personal leave'],
  ]
  for (const [pattern, label] of map) if (pattern.test(text)) return label
  return ''
}

/** Rule-based natural-language interpretation of a disruption. Works without any AI service. */
export function parseDisruption(input: string, ctx: ParserContext): ParsedDisruption {
  const text = input.toLowerCase().replace(/\s+/g, ' ').trim()
  const notes: string[] = []
  const teacher = matchTeacher(text, ctx.teachers)
  const room = matchRoom(text, ctx.rooms)

  let kind: ParsedDisruption['kind'] = null
  if (teacher && (!room || ABSENCE_WORDS.test(text) || teacher.score >= room.score)) kind = 'teacher_absence'
  else if (room) kind = 'room_unavailable'

  if (kind === 'teacher_absence' && !ABSENCE_WORDS.test(text)) notes.push('No absence keyword found, so this is assumed to be a teacher absence.')
  if (kind === 'room_unavailable' && !ROOM_WORDS.test(text)) notes.push('Assumed the room is unavailable.')
  if (!kind) notes.push('Could not identify a teacher or room. Pick one below.')

  const dayResult = matchDay(text, ctx)
  if (dayResult.note) notes.push(dayResult.note)
  if (!dayResult.day) notes.push('No day mentioned, so today is used.')
  const day = dayResult.day ?? getTodayDay(ctx.settings as SchoolSettings, ctx.now ?? new Date())

  const periodResult = matchPeriods(text, ctx.settings.periods)
  if (periodResult.note) notes.push(periodResult.note)
  if (periodResult.ids.length === 0) notes.push('No specific periods mentioned, so the whole day is used.')

  let confidence = 0.3
  if (kind) confidence += 0.35 * Math.min(1, (kind === 'teacher_absence' ? teacher!.score : room!.score) / 3)
  if (dayResult.day) confidence += 0.2
  if (periodResult.ids.length || /\b(all day|whole day|full day)\b/.test(text)) confidence += 0.15

  return {
    kind,
    teacherId: kind === 'teacher_absence' ? teacher!.id : null,
    roomId: kind === 'room_unavailable' ? room!.id : null,
    day,
    periodIds: periodResult.ids,
    reason: matchReason(input, text),
    confidence: Math.round(Math.min(1, confidence) * 100) / 100,
    notes,
  }
}
