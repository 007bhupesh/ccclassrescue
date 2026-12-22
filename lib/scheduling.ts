import type {
  Conflict,
  Day,
  Disruption,
  SchoolState,
  Session,
  SessionChange,
  Suggestion,
} from './types'
import { activeSessions, createLookups, describeSession, shortClassLabel, slotKey } from './school-utils'

function disruptionCovers(disruption: Disruption, day: Day, periodId: string) {
  return (
    disruption.status !== 'dismissed' &&
    disruption.day === day &&
    (disruption.periodIds.length === 0 || disruption.periodIds.includes(periodId))
  )
}

export function findTeacherAbsence(
  disruptions: Disruption[],
  teacherId: string,
  day: Day,
  periodId: string,
) {
  return disruptions.find(
    (d) => d.kind === 'teacher_absence' && d.teacherId === teacherId && disruptionCovers(d, day, periodId),
  )
}

export function findRoomBlock(
  state: SchoolState,
  roomId: string,
  day: Day,
  periodId: string,
  extraDisruptions: Disruption[] = [],
) {
  const room = state.rooms.find((r) => r.id === roomId)
  if (room && !room.available) return room.unavailableNote || 'Marked unavailable'
  const disruption = [...state.disruptions, ...extraDisruptions].find(
    (d) => d.kind === 'room_unavailable' && d.roomId === roomId && disruptionCovers(d, day, periodId),
  )
  return disruption ? disruption.reason || 'Reported unavailable' : null
}

function conflictId(type: string, sessionIds: string[]) {
  return `${type}:${[...sessionIds].sort().join(',')}`
}

/** Detects every clash and rule violation in the given timetable. */
export function detectConflicts(state: SchoolState, sessions: Session[] = state.sessions): Conflict[] {
  const lookups = createLookups(state)
  const conflicts: Conflict[] = []
  const active = activeSessions(sessions)
  const bySlot = new Map<string, Session[]>()
  for (const session of active) {
    const key = slotKey(session.day, session.periodId)
    const list = bySlot.get(key) ?? []
    list.push(session)
    bySlot.set(key, list)
  }

  const pushGroupConflicts = (
    group: Session[],
    keyOf: (s: Session) => string,
    type: Conflict['type'],
    label: (s: Session) => string,
  ) => {
    const byKey = new Map<string, Session[]>()
    for (const s of group) {
      const list = byKey.get(keyOf(s)) ?? []
      list.push(s)
      byKey.set(keyOf(s), list)
    }
    for (const list of byKey.values()) {
      if (list.length < 2) continue
      const ids = list.map((s) => s.id)
      const classes = list.map((s) => shortClassLabel(lookups.classById.get(s.classId))).join(', ')
      conflicts.push({
        id: conflictId(type, ids),
        type,
        severity: 'error',
        sessionIds: ids,
        day: list[0].day,
        periodId: list[0].periodId,
        message: `${label(list[0])} is booked ${list.length} times at once (${classes}).`,
      })
    }
  }

  for (const group of bySlot.values()) {
    pushGroupConflicts(group, (s) => s.teacherId, 'teacher_double_booked', (s) =>
      lookups.teacherById.get(s.teacherId)?.name ?? 'A teacher',
    )
    pushGroupConflicts(group, (s) => s.classId, 'class_double_booked', (s) =>
      `Class ${shortClassLabel(lookups.classById.get(s.classId))}`,
    )
    pushGroupConflicts(group, (s) => s.roomId, 'room_double_booked', (s) =>
      lookups.roomById.get(s.roomId)?.name ?? 'A room',
    )
  }

  const dayLoad = new Map<string, Session[]>()
  for (const session of active) {
    const teacher = lookups.teacherById.get(session.teacherId)
    const room = lookups.roomById.get(session.roomId)
    const schoolClass = lookups.classById.get(session.classId)
    const subject = lookups.subjectById.get(session.subjectId)
    const where = describeSession(session, lookups)
    const base = { sessionIds: [session.id], day: session.day, periodId: session.periodId }

    if (!teacher || !room || !schoolClass || !subject) {
      conflicts.push({
        ...base,
        id: conflictId('missing_reference', [session.id]),
        type: 'missing_reference',
        severity: 'error',
        message: `${where} refers to a teacher, room, class or subject that no longer exists.`,
      })
      continue
    }

    const loadKey = `${teacher.id}:${session.day}`
    dayLoad.set(loadKey, [...(dayLoad.get(loadKey) ?? []), session])

    if (teacher.status === 'on_leave') {
      conflicts.push({
        ...base,
        id: conflictId('teacher_on_leave', [session.id]),
        type: 'teacher_on_leave',
        severity: 'error',
        message: `${teacher.name} is on leave but is scheduled for ${where}.`,
      })
    } else if (findTeacherAbsence(state.disruptions, teacher.id, session.day, session.periodId)) {
      conflicts.push({
        ...base,
        id: conflictId('teacher_absent', [session.id]),
        type: 'teacher_absent',
        severity: 'error',
        message: `${teacher.name} is marked absent for ${where}.`,
      })
    }

    const roomBlock = findRoomBlock(state, room.id, session.day, session.periodId)
    if (roomBlock) {
      conflicts.push({
        ...base,
        id: conflictId('room_unavailable', [session.id]),
        type: 'room_unavailable',
        severity: 'error',
        message: `${room.name} is unavailable (${roomBlock}) for ${where}.`,
      })
    }

    if (teacher.unavailableSlots.includes(slotKey(session.day, session.periodId))) {
      conflicts.push({
        ...base,
        id: conflictId('teacher_unavailable', [session.id]),
        type: 'teacher_unavailable',
        severity: 'warning',
        message: `${teacher.name} has marked this period as unavailable (${where}).`,
      })
    }

    if (state.settings.enforceRoomCapacity && room.capacity < schoolClass.size) {
      conflicts.push({
        ...base,
        id: conflictId('room_capacity', [session.id]),
        type: 'room_capacity',
        severity: 'warning',
        message: `${room.name} seats ${room.capacity} but ${shortClassLabel(schoolClass)} has ${schoolClass.size} students.`,
      })
    }

    if (!teacher.subjectIds.includes(subject.id) && !session.note.toLowerCase().startsWith('cover')) {
      conflicts.push({
        ...base,
        id: conflictId('teacher_not_qualified', [session.id]),
        type: 'teacher_not_qualified',
        severity: 'warning',
        message: `${teacher.name} is not assigned to teach ${subject.name} (${where}).`,
      })
    }
  }

  for (const [key, list] of dayLoad) {
    const teacher = lookups.teacherById.get(key.split(':')[0])
    if (teacher && list.length > teacher.maxPeriodsPerDay) {
      const ids = list.map((s) => s.id)
      conflicts.push({
        id: conflictId('teacher_overloaded', ids),
        type: 'teacher_overloaded',
        severity: 'warning',
        sessionIds: ids,
        day: list[0].day,
        periodId: list[0].periodId,
        message: `${teacher.name} has ${list.length} periods on ${list[0].day} (limit ${teacher.maxPeriodsPerDay}).`,
      })
    }
  }

  return conflicts
}

export function applyChanges(sessions: Session[], changes: SessionChange[]): Session[] {
  let next = [...sessions]
  for (const change of changes) {
    if (change.after === null) {
      next = next.filter((s) => s.id !== change.sessionId)
    } else if (change.before === null) {
      next = [...next.filter((s) => s.id !== change.sessionId), change.after]
    } else {
      const after = change.after
      next = next.map((s) => (s.id === change.sessionId ? after : s))
    }
  }
  return next
}

export function reverseChanges(changes: SessionChange[]): SessionChange[] {
  return [...changes].reverse().map((c) => ({
    sessionId: c.sessionId,
    before: c.after,
    after: c.before,
    explanation: `Undo: ${c.explanation}`,
  }))
}

/** Conflicts that a change set would introduce or leave on the sessions it touches. */
export function validateChanges(
  state: SchoolState,
  changes: SessionChange[],
  extraDisruptions: Disruption[] = [],
): Conflict[] {
  const projected: SchoolState = {
    ...state,
    disruptions: [...state.disruptions, ...extraDisruptions],
    sessions: applyChanges(state.sessions, changes),
  }
  const touched = new Set(changes.map((c) => c.sessionId))
  return detectConflicts(projected).filter((c) => c.sessionIds.some((id) => touched.has(id)))
}

/** Detects pre-existing stale changes: the session no longer matches the recorded `before`. */
export function findStaleChanges(state: SchoolState, changes: SessionChange[]) {
  return changes.filter((change) => {
    const current = state.sessions.find((s) => s.id === change.sessionId) ?? null
    if (change.before === null) return current !== null
    if (current === null) return true
    return JSON.stringify(current) !== JSON.stringify(change.before)
  })
}

export function findAffectedSessions(state: SchoolState, disruption: Disruption) {
  return activeSessions(state.sessions)
    .filter((s) => {
      if (s.day !== disruption.day) return false
      if (disruption.periodIds.length > 0 && !disruption.periodIds.includes(s.periodId)) return false
      if (disruption.kind === 'teacher_absence') return s.teacherId === disruption.teacherId
      return s.roomId === disruption.roomId
    })
    .sort(
      (a, b) =>
        state.settings.periods.findIndex((p) => p.id === a.periodId) -
        state.settings.periods.findIndex((p) => p.id === b.periodId),
    )
}

interface PlanContext {
  plannedTeacherLoad: Map<string, number>
  plannedRoomSlots: Set<string>
}

function teacherOptions(
  state: SchoolState,
  session: Session,
  disruption: Disruption,
  context: PlanContext,
): Suggestion[] {
  const lookups = createLookups(state)
  const subject = lookups.subjectById.get(session.subjectId)
  const schoolClass = lookups.classById.get(session.classId)
  const active = activeSessions(state.sessions)
  const busyAtSlot = new Set(
    active.filter((s) => s.day === session.day && s.periodId === session.periodId).map((s) => s.teacherId),
  )
  const disruptions = [...state.disruptions, disruption]
  const options: Suggestion[] = []

  for (const teacher of state.teachers) {
    if (teacher.id === session.teacherId || teacher.status !== 'active') continue
    if (busyAtSlot.has(teacher.id)) continue
    if (context.plannedTeacherLoad.has(`${teacher.id}:${slotKey(session.day, session.periodId)}`)) continue
    if (findTeacherAbsence(disruptions, teacher.id, session.day, session.periodId)) continue
    if (teacher.unavailableSlots.includes(slotKey(session.day, session.periodId))) continue

    const ownLoad = active.filter((s) => s.teacherId === teacher.id && s.day === session.day)
    const plannedCovers = context.plannedTeacherLoad.get(`${teacher.id}:${session.day}`) ?? 0
    const dayLoad = ownLoad.length + plannedCovers
    if (dayLoad >= teacher.maxPeriodsPerDay) continue
    const existingCovers = ownLoad.filter((s) => s.note.toLowerCase().startsWith('cover')).length
    if (existingCovers + plannedCovers >= state.settings.maxSubstitutionsPerDay) continue

    const reasons: string[] = []
    const warnings: string[] = []
    let score = 30
    const teachesSubject = subject ? teacher.subjectIds.includes(subject.id) : false
    if (teachesSubject) {
      score += state.settings.preferSameSubject ? 40 : 15
      reasons.push(`Teaches ${subject?.name}, so the lesson can continue as planned`)
    } else {
      warnings.push(`Does not teach ${subject?.name ?? 'this subject'}; this becomes a supervised cover lesson`)
    }
    const qualified = subject
      ? teacher.qualifications.some((q) => q.toLowerCase().includes(subject.name.toLowerCase()))
      : false
    if (qualified && !teachesSubject) {
      score += 15
      reasons.push(`Holds a qualification in ${subject?.name}`)
    }
    if (schoolClass?.classTeacherId === teacher.id) {
      score += 10
      reasons.push(`Class teacher of ${shortClassLabel(schoolClass)}`)
    } else if (active.some((s) => s.teacherId === teacher.id && s.classId === session.classId)) {
      score += 8
      reasons.push(`Already teaches ${shortClassLabel(schoolClass)}`)
    }
    const spare = teacher.maxPeriodsPerDay - dayLoad
    score += spare * 3
    reasons.push(`Free this period, with ${dayLoad} of ${teacher.maxPeriodsPerDay} periods booked that day`)

    options.push({
      id: `sug_${session.id}_${teacher.id}`,
      sessionId: session.id,
      kind: 'substitute_teacher',
      teacherId: teacher.id,
      score: Math.min(100, score),
      reasons,
      warnings,
    })
  }
  return options.sort((a, b) => b.score - a.score).slice(0, 3)
}

function roomOptions(
  state: SchoolState,
  session: Session,
  disruption: Disruption,
  context: PlanContext,
): Suggestion[] {
  const lookups = createLookups(state)
  const original = lookups.roomById.get(session.roomId)
  const schoolClass = lookups.classById.get(session.classId)
  const subject = lookups.subjectById.get(session.subjectId)
  const occupied = new Set(
    activeSessions(state.sessions)
      .filter((s) => s.day === session.day && s.periodId === session.periodId)
      .map((s) => s.roomId),
  )
  const options: Suggestion[] = []

  for (const room of state.rooms) {
    if (room.id === session.roomId || occupied.has(room.id)) continue
    if (context.plannedRoomSlots.has(`${room.id}:${slotKey(session.day, session.periodId)}`)) continue
    if (findRoomBlock(state, room.id, session.day, session.periodId, [disruption])) continue

    const reasons: string[] = []
    const warnings: string[] = []
    let score = 30
    const classSize = schoolClass?.size ?? 0
    if (room.capacity >= classSize) {
      score += 20
      reasons.push(`Seats ${room.capacity}, enough for ${classSize} students`)
    } else {
      if (state.settings.enforceRoomCapacity) continue
      score -= 25
      warnings.push(`Seats only ${room.capacity} for ${classSize} students`)
    }
    if (original?.type === 'laboratory') {
      if (room.type === 'laboratory' && subject && room.subjectIds.includes(subject.id)) {
        score += 40
        reasons.push(`Laboratory equipped for ${subject.name} practicals`)
      } else if (room.type === 'laboratory') {
        score += 10
        reasons.push('Another laboratory, partially suitable for practical work')
      } else {
        warnings.push('General classroom, so practical work must become theory')
      }
    } else if (room.type === 'classroom') {
      score += 15
      reasons.push('General classroom, same type as the original room')
    } else {
      score -= 10
      warnings.push('Uses a laboratory that may be needed for practicals')
    }
    if (schoolClass?.homeRoomId === room.id) {
      score += 20
      reasons.push(`Home room of ${shortClassLabel(schoolClass)}`)
    }
    if (original && room.building === original.building) {
      score += 8
      reasons.push(`Same building (${room.building}), so students move a short distance`)
    }

    options.push({
      id: `sug_${session.id}_${room.id}`,
      sessionId: session.id,
      kind: 'change_room',
      roomId: room.id,
      score: Math.max(0, Math.min(100, score)),
      reasons,
      warnings,
    })
  }
  return options.sort((a, b) => b.score - a.score).slice(0, 3)
}

function cancelOption(session: Session, hasAlternatives: boolean): Suggestion {
  return {
    id: `sug_${session.id}_cancel`,
    sessionId: session.id,
    kind: 'cancel',
    score: hasAlternatives ? 5 : 20,
    reasons: hasAlternatives
      ? ['Keeps the timetable unchanged for everyone else']
      : ['No available replacement meets the scheduling rules'],
    warnings: ['Students lose this lesson; it is marked as a supervised study period'],
  }
}

export interface RescuePlan {
  affected: Session[]
  options: Record<string, Suggestion[]>
  selected: Record<string, string>
}

export function buildRescuePlan(state: SchoolState, disruption: Disruption): RescuePlan {
  const affected = findAffectedSessions(state, disruption)
  const context: PlanContext = { plannedTeacherLoad: new Map(), plannedRoomSlots: new Set() }
  const options: Record<string, Suggestion[]> = {}
  const selected: Record<string, string> = {}

  for (const session of affected) {
    const found =
      disruption.kind === 'teacher_absence'
        ? teacherOptions(state, session, disruption, context)
        : roomOptions(state, session, disruption, context)
    const list = [...found, cancelOption(session, found.length > 0)]
    options[session.id] = list
    const best = list[0]
    selected[session.id] = best.id
    if (best.teacherId) {
      const loadKey = `${best.teacherId}:${session.day}`
      context.plannedTeacherLoad.set(loadKey, (context.plannedTeacherLoad.get(loadKey) ?? 0) + 1)
      context.plannedTeacherLoad.set(`${best.teacherId}:${slotKey(session.day, session.periodId)}`, 1)
    }
    if (best.roomId) context.plannedRoomSlots.add(`${best.roomId}:${slotKey(session.day, session.periodId)}`)
  }
  return { affected, options, selected }
}

export function suggestionToChange(
  state: SchoolState,
  session: Session,
  suggestion: Suggestion,
  disruption: Disruption,
): SessionChange {
  const lookups = createLookups(state)
  const where = describeSession(session, lookups)
  const absent = lookups.teacherById.get(session.teacherId)?.name ?? 'absent teacher'
  const oldRoom = lookups.roomById.get(session.roomId)?.name ?? 'original room'
  const why = suggestion.reasons.length ? ` (${suggestion.reasons[0].toLowerCase()})` : ''

  if (suggestion.kind === 'substitute_teacher' && suggestion.teacherId) {
    const name = lookups.teacherById.get(suggestion.teacherId)?.name ?? 'Substitute'
    return {
      sessionId: session.id,
      before: session,
      after: { ...session, teacherId: suggestion.teacherId, note: `Cover for ${absent}` },
      explanation: `${where}: ${name} covers for ${absent}${why}.`,
    }
  }
  if (suggestion.kind === 'change_room' && suggestion.roomId) {
    const name = lookups.roomById.get(suggestion.roomId)?.name ?? 'new room'
    return {
      sessionId: session.id,
      before: session,
      after: { ...session, roomId: suggestion.roomId, note: `Moved from ${oldRoom}` },
      explanation: `${where}: moves from ${oldRoom} to ${name}${why}.`,
    }
  }
  return {
    sessionId: session.id,
    before: session,
    after: {
      ...session,
      status: 'cancelled',
      note: `Supervised study: ${disruption.reason || 'disruption'}`,
    },
    explanation: `${where}: becomes a supervised study period.`,
  }
}
