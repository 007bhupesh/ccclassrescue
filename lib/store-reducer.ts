import type {
  ChangeRequest,
  Disruption,
  Notice,
  Room,
  SchoolClass,
  SchoolSettings,
  SchoolState,
  Session,
  SessionChange,
  Subject,
  Teacher,
} from './types'
import { applyChanges, findStaleChanges, reverseChanges, validateChanges } from './scheduling'
import { createLookups, dayLabel, nowIso, shortClassLabel, uid } from './school-utils'
import { createSeedState } from './seed'

export type SchoolAction =
  | { type: 'teacher/save'; teacher: Teacher }
  | { type: 'teacher/delete'; id: string }
  | { type: 'room/save'; room: Room }
  | { type: 'room/delete'; id: string }
  | { type: 'class/save'; schoolClass: SchoolClass }
  | { type: 'class/delete'; id: string }
  | { type: 'subject/save'; subject: Subject }
  | { type: 'subject/delete'; id: string }
  | { type: 'settings/update'; settings: Partial<SchoolSettings> }
  | { type: 'request/create'; request: ChangeRequest; disruption?: Disruption }
  | { type: 'request/approve'; id: string; note: string }
  | { type: 'request/reject'; id: string; note: string }
  | { type: 'request/undo'; id: string }
  | { type: 'disruption/save'; disruption: Disruption }
  | { type: 'disruption/dismiss'; id: string }
  | { type: 'notice/add'; notice: Notice }
  | { type: 'notice/read'; id: string }
  | { type: 'notice/readAll' }
  | { type: 'notice/delete'; id: string }
  | { type: 'reset' }

function upsert<T extends { id: string }>(list: T[], item: T) {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]
}

function buildNotices(state: SchoolState, request: ChangeRequest): Notice[] {
  const lookups = createLookups(state)
  const createdAt = nowIso()
  const byClass = new Map<string, SessionChange[]>()
  const byTeacher = new Map<string, SessionChange[]>()
  for (const change of request.changes) {
    const session = change.after ?? change.before
    if (!session) continue
    byClass.set(session.classId, [...(byClass.get(session.classId) ?? []), change])
    const teachers = new Set([change.before?.teacherId, change.after?.teacherId].filter(Boolean) as string[])
    for (const teacherId of teachers) byTeacher.set(teacherId, [...(byTeacher.get(teacherId) ?? []), change])
  }

  const line = (change: SessionChange) => {
    const s = change.after ?? change.before!
    const subject = lookups.subjectById.get(s.subjectId)?.name ?? 'Lesson'
    const period = lookups.periodById.get(s.periodId)
    const when = `${dayLabel(s.day)} ${period?.label ?? ''} (${period?.start ?? ''})`
    if (!change.after) return `• ${subject} on ${when} has been removed.`
    if (change.after.status === 'cancelled') return `• ${subject} on ${when} is now a supervised study period.`
    const teacher = lookups.teacherById.get(change.after.teacherId)?.name
    const room = lookups.roomById.get(change.after.roomId)?.name
    return `• ${subject} on ${when}: ${teacher} in ${room}.`
  }

  const notices: Notice[] = []
  for (const [classId, changes] of byClass) {
    const label = shortClassLabel(lookups.classById.get(classId))
    notices.push({
      id: uid('n'),
      audience: 'students',
      title: `Timetable update for ${label}`,
      body: `Dear students of ${label}, please note the following changes:\n${changes.map(line).join('\n')}`,
      classId,
      teacherId: null,
      changeRequestId: request.id,
      createdAt,
      read: false,
    })
  }
  for (const [teacherId, changes] of byTeacher) {
    const name = lookups.teacherById.get(teacherId)?.name ?? 'Teacher'
    notices.push({
      id: uid('n'),
      audience: 'teachers',
      title: `Schedule update for ${name}`,
      body: `Dear ${name}, your schedule has changed:\n${changes
        .map((c) => {
          const s = c.after ?? c.before!
          const cls = shortClassLabel(lookups.classById.get(s.classId))
          const assigned = c.after?.teacherId === teacherId && c.after.status === 'scheduled'
          return `${line(c)} ${assigned ? `You will take ${cls}.` : `You are released from ${cls}.`}`
        })
        .join('\n')}`,
      classId: null,
      teacherId,
      changeRequestId: request.id,
      createdAt,
      read: false,
    })
  }
  return notices
}

function setDisruptionStatus(state: SchoolState, id: string | null, status: Disruption['status']) {
  if (!id) return state.disruptions
  return state.disruptions.map((d) => (d.id === id ? { ...d, status } : d))
}

export function schoolReducer(state: SchoolState, action: SchoolAction): SchoolState {
  switch (action.type) {
    case 'teacher/save':
      return { ...state, teachers: upsert(state.teachers, action.teacher) }
    case 'teacher/delete':
      return {
        ...state,
        teachers: state.teachers.filter((t) => t.id !== action.id),
        classes: state.classes.map((c) => (c.classTeacherId === action.id ? { ...c, classTeacherId: null } : c)),
      }
    case 'room/save':
      return { ...state, rooms: upsert(state.rooms, action.room) }
    case 'room/delete':
      return {
        ...state,
        rooms: state.rooms.filter((r) => r.id !== action.id),
        classes: state.classes.map((c) => (c.homeRoomId === action.id ? { ...c, homeRoomId: null } : c)),
      }
    case 'class/save':
      return { ...state, classes: upsert(state.classes, action.schoolClass) }
    case 'class/delete':
      return { ...state, classes: state.classes.filter((c) => c.id !== action.id) }
    case 'subject/save':
      return { ...state, subjects: upsert(state.subjects, action.subject) }
    case 'subject/delete':
      return {
        ...state,
        subjects: state.subjects.filter((s) => s.id !== action.id),
        teachers: state.teachers.map((t) => ({ ...t, subjectIds: t.subjectIds.filter((id) => id !== action.id) })),
        rooms: state.rooms.map((r) => ({ ...r, subjectIds: r.subjectIds.filter((id) => id !== action.id) })),
      }
    case 'settings/update':
      return { ...state, settings: { ...state.settings, ...action.settings } }
    case 'disruption/save':
      return { ...state, disruptions: upsert(state.disruptions, action.disruption) }
    case 'disruption/dismiss':
      return { ...state, disruptions: setDisruptionStatus(state, action.id, 'dismissed') }
    case 'request/create': {
      const disruptions = action.disruption
        ? upsert(state.disruptions, { ...action.disruption, status: 'pending' as const })
        : state.disruptions
      return { ...state, disruptions, changeRequests: [action.request, ...state.changeRequests] }
    }
    case 'request/approve': {
      const request = state.changeRequests.find((r) => r.id === action.id)
      if (!request || request.status !== 'pending') return state
      if (findStaleChanges(state, request.changes).length > 0) return state
      if (validateChanges(state, request.changes).some((c) => c.severity === 'error')) return state
      const decided: ChangeRequest = { ...request, status: 'approved', decidedAt: nowIso(), decisionNote: action.note }
      const next: SchoolState = {
        ...state,
        sessions: applyChanges(state.sessions, request.changes),
        disruptions: setDisruptionStatus(state, request.disruptionId, 'resolved'),
        changeRequests: state.changeRequests.map((r) => (r.id === request.id ? decided : r)),
      }
      return state.settings.autoGenerateNotices
        ? { ...next, notices: [...buildNotices(next, decided), ...next.notices] }
        : next
    }
    case 'request/reject': {
      const request = state.changeRequests.find((r) => r.id === action.id)
      if (!request || request.status !== 'pending') return state
      return {
        ...state,
        disruptions: setDisruptionStatus(state, request.disruptionId, 'open'),
        changeRequests: state.changeRequests.map((r) =>
          r.id === request.id ? { ...r, status: 'rejected', decidedAt: nowIso(), decisionNote: action.note } : r,
        ),
      }
    }
    case 'request/undo': {
      const request = state.changeRequests.find((r) => r.id === action.id)
      if (!request || request.status !== 'approved') return state
      const reverse = reverseChanges(request.changes)
      if (findStaleChanges(state, reverse).length > 0) return state
      const undone: ChangeRequest = { ...request, status: 'undone', undoneAt: nowIso() }
      return {
        ...state,
        sessions: applyChanges(state.sessions, reverse),
        disruptions: setDisruptionStatus(state, request.disruptionId, 'open'),
        changeRequests: state.changeRequests.map((r) => (r.id === request.id ? undone : r)),
        notices: [
          {
            id: uid('n'),
            audience: 'all',
            title: `Change reverted: ${request.title}`,
            body: `The approved change "${request.title}" has been undone. The previous timetable is back in effect.`,
            classId: null,
            teacherId: null,
            changeRequestId: request.id,
            createdAt: nowIso(),
            read: false,
          },
          ...state.notices,
        ],
      }
    }
    case 'notice/add':
      return { ...state, notices: [action.notice, ...state.notices] }
    case 'notice/read':
      return { ...state, notices: state.notices.map((n) => (n.id === action.id ? { ...n, read: true } : n)) }
    case 'notice/readAll':
      return { ...state, notices: state.notices.map((n) => ({ ...n, read: true })) }
    case 'notice/delete':
      return { ...state, notices: state.notices.filter((n) => n.id !== action.id) }
    case 'reset':
      return createSeedState()
    default:
      return state
  }
}

export function sessionsUsing(state: SchoolState, key: keyof Pick<Session, 'teacherId' | 'roomId' | 'classId' | 'subjectId'>, id: string) {
  return state.sessions.filter((s) => s[key] === id)
}

export function latestApprovedRequest(state: SchoolState) {
  return state.changeRequests
    .filter((r) => r.status === 'approved' && r.decidedAt)
    .sort((a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? ''))[0]
}
