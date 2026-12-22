export const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
export type Day = (typeof ALL_DAYS)[number]

export const DAY_LABELS: Record<Day, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
}

export interface Period {
  id: string
  label: string
  start: string
  end: string
}

export interface Subject {
  id: string
  name: string
  code: string
  requiresLab: boolean
}

export type TeacherStatus = 'active' | 'on_leave'

export interface Teacher {
  id: string
  name: string
  email: string
  phone: string
  subjectIds: string[]
  qualifications: string[]
  maxPeriodsPerDay: number
  /** Slot keys (see `slotKey`) the teacher is never available for. */
  unavailableSlots: string[]
  status: TeacherStatus
}

export type RoomType = 'classroom' | 'laboratory'

export interface Room {
  id: string
  name: string
  type: RoomType
  building: string
  capacity: number
  equipment: string[]
  facilities: string[]
  /** Subjects a laboratory is equipped for. Empty for general classrooms. */
  subjectIds: string[]
  available: boolean
  unavailableNote: string
}

export interface SchoolClass {
  id: string
  grade: string
  section: string
  size: number
  classTeacherId: string | null
  homeRoomId: string | null
}

export type SessionStatus = 'scheduled' | 'cancelled'

export interface Session {
  id: string
  classId: string
  subjectId: string
  teacherId: string
  roomId: string
  day: Day
  periodId: string
  status: SessionStatus
  note: string
}

export type DisruptionKind = 'teacher_absence' | 'room_unavailable'
export type DisruptionStatus = 'open' | 'pending' | 'resolved' | 'dismissed'

export interface Disruption {
  id: string
  kind: DisruptionKind
  teacherId: string | null
  roomId: string | null
  day: Day
  /** Empty means the whole day. */
  periodIds: string[]
  reason: string
  description: string
  source: 'manual' | 'assistant'
  status: DisruptionStatus
  createdAt: string
}

export type SuggestionKind = 'substitute_teacher' | 'change_room' | 'cancel'

export interface Suggestion {
  id: string
  sessionId: string
  kind: SuggestionKind
  teacherId?: string
  roomId?: string
  score: number
  reasons: string[]
  warnings: string[]
}

export interface SessionChange {
  sessionId: string
  before: Session | null
  after: Session | null
  explanation: string
}

export type ChangeRequestStatus = 'pending' | 'approved' | 'rejected' | 'undone'

export interface ChangeRequest {
  id: string
  title: string
  summary: string
  source: 'rescue' | 'timetable' | 'teacher' | 'room'
  disruptionId: string | null
  changes: SessionChange[]
  status: ChangeRequestStatus
  createdAt: string
  decidedAt: string | null
  decisionNote: string
  undoneAt: string | null
}

export type NoticeAudience = 'students' | 'teachers' | 'all'

export interface Notice {
  id: string
  audience: NoticeAudience
  title: string
  body: string
  classId: string | null
  teacherId: string | null
  changeRequestId: string | null
  createdAt: string
  read: boolean
}

export interface SchoolSettings {
  schoolName: string
  academicYear: string
  timeZone: string
  days: Day[]
  periods: Period[]
  maxSubstitutionsPerDay: number
  preferSameSubject: boolean
  enforceRoomCapacity: boolean
  autoGenerateNotices: boolean
}

export interface SchoolState {
  settings: SchoolSettings
  subjects: Subject[]
  teachers: Teacher[]
  rooms: Room[]
  classes: SchoolClass[]
  sessions: Session[]
  disruptions: Disruption[]
  changeRequests: ChangeRequest[]
  notices: Notice[]
}

export type ConflictType =
  | 'teacher_double_booked'
  | 'class_double_booked'
  | 'room_double_booked'
  | 'teacher_absent'
  | 'teacher_on_leave'
  | 'room_unavailable'
  | 'teacher_unavailable'
  | 'room_capacity'
  | 'teacher_not_qualified'
  | 'teacher_overloaded'
  | 'missing_reference'

export interface Conflict {
  id: string
  type: ConflictType
  severity: 'error' | 'warning'
  sessionIds: string[]
  day: Day
  periodId: string
  message: string
}

export interface ParsedDisruption {
  kind: DisruptionKind | null
  teacherId: string | null
  roomId: string | null
  day: Day | null
  periodIds: string[]
  reason: string
  confidence: number
  notes: string[]
}
