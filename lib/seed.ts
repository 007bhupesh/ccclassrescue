import type {
  Day,
  Period,
  Room,
  SchoolClass,
  SchoolSettings,
  SchoolState,
  Session,
  Subject,
  Teacher,
} from './types'
import { slotKey } from './school-utils'

const periods: Period[] = [
  { id: 'p1', label: 'Period 1', start: '08:00', end: '08:45' },
  { id: 'p2', label: 'Period 2', start: '08:50', end: '09:35' },
  { id: 'p3', label: 'Period 3', start: '09:40', end: '10:25' },
  { id: 'p4', label: 'Period 4', start: '10:45', end: '11:30' },
  { id: 'p5', label: 'Period 5', start: '11:35', end: '12:20' },
  { id: 'p6', label: 'Period 6', start: '13:00', end: '13:45' },
  { id: 'p7', label: 'Period 7', start: '13:50', end: '14:35' },
]

const days: Day[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']

const settings: SchoolSettings = {
  schoolName: 'Greenfield Public School',
  academicYear: '2026–27',
  timeZone: 'Asia/Kolkata',
  days,
  periods,
  maxSubstitutionsPerDay: 2,
  preferSameSubject: true,
  enforceRoomCapacity: true,
  autoGenerateNotices: true,
}

const subjects: Subject[] = [
  { id: 'math', name: 'Mathematics', code: 'MAT', requiresLab: false },
  { id: 'eng', name: 'English', code: 'ENG', requiresLab: false },
  { id: 'phy', name: 'Physics', code: 'PHY', requiresLab: true },
  { id: 'chem', name: 'Chemistry', code: 'CHE', requiresLab: true },
  { id: 'bio', name: 'Biology', code: 'BIO', requiresLab: true },
  { id: 'hin', name: 'Hindi', code: 'HIN', requiresLab: false },
  { id: 'hist', name: 'History', code: 'HIS', requiresLab: false },
  { id: 'geo', name: 'Geography', code: 'GEO', requiresLab: false },
  { id: 'cs', name: 'Computer Science', code: 'CSC', requiresLab: true },
  { id: 'pe', name: 'Physical Education', code: 'PED', requiresLab: false },
]

function teacher(
  id: string,
  name: string,
  subjectIds: string[],
  qualifications: string[],
  extra: Partial<Teacher> = {},
): Teacher {
  const handle = name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')
  return {
    id,
    name,
    email: `${handle}@greenfield.edu`,
    phone: '',
    subjectIds,
    qualifications,
    maxPeriodsPerDay: 6,
    unavailableSlots: [],
    status: 'active',
    ...extra,
  }
}

const teachers: Teacher[] = [
  teacher('t_sharma', 'Anita Sharma', ['math'], ['M.Sc. Mathematics', 'B.Ed.']),
  teacher('t_kumar', 'Rajesh Kumar', ['math', 'phy'], ['M.Sc. Physics', 'B.Ed.']),
  teacher('t_nair', 'Priya Nair', ['eng'], ['M.A. English Literature']),
  teacher('t_fernandes', 'David Fernandes', ['eng', 'hist'], ['M.A. History', 'TEFL']),
  teacher('t_iyer', 'Suresh Iyer', ['phy'], ['M.Sc. Physics', 'Mathematics minor']),
  teacher('t_joshi', 'Meera Joshi', ['chem'], ['M.Sc. Chemistry', 'Biology minor']),
  teacher('t_mehta', 'Arjun Mehta', ['chem', 'bio'], ['M.Sc. Biochemistry']),
  teacher('t_rao', 'Kavita Rao', ['bio'], ['M.Sc. Botany', 'Chemistry minor']),
  teacher('t_gupta', 'Neha Gupta', ['hin'], ['M.A. Hindi', 'B.Ed.'], {
    unavailableSlots: [slotKey('Fri', 'p7')],
  }),
  teacher('t_khan', 'Imran Khan', ['hist', 'geo'], ['M.A. Geography']),
  teacher('t_menon', 'Lakshmi Menon', ['geo'], ['M.A. Geography', 'History minor']),
  teacher('t_singh', 'Vikram Singh', ['cs'], ['B.Tech Computer Science']),
  teacher('t_das', 'Rohan Das', ['pe'], ['B.P.Ed.']),
  teacher('t_patel', 'Sunita Patel', ['math', 'cs'], ['M.Sc. Mathematics', 'Computer Science diploma']),
]

function room(
  id: string,
  name: string,
  type: Room['type'],
  building: string,
  capacity: number,
  equipment: string[],
  facilities: string[],
  subjectIds: string[] = [],
): Room {
  return { id, name, type, building, capacity, equipment, facilities, subjectIds, available: true, unavailableNote: '' }
}

const rooms: Room[] = [
  room('r_101', 'Room 101', 'classroom', 'Main Block', 40, ['Smart board', 'Projector'], ['Ceiling fans']),
  room('r_102', 'Room 102', 'classroom', 'Main Block', 40, ['Whiteboard'], ['Ceiling fans']),
  room('r_103', 'Room 103', 'classroom', 'Main Block', 42, ['Smart board'], ['Air conditioning']),
  room('r_201', 'Room 201', 'classroom', 'Main Block', 40, ['Projector'], ['Ceiling fans']),
  room('r_202', 'Room 202', 'classroom', 'Main Block', 38, ['Whiteboard'], ['Ceiling fans']),
  room('r_203', 'Room 203', 'classroom', 'Main Block', 45, ['Smart board', 'Speakers'], ['Air conditioning']),
  room('r_204', 'Room 204', 'classroom', 'Main Block', 30, ['Whiteboard'], ['Ceiling fans']),
  room('r_phy', 'Physics Lab', 'laboratory', 'Science Block', 40, ['Optics kits', 'Oscilloscopes'], ['Fume-free benches'], ['phy']),
  room('r_chem', 'Chemistry Lab', 'laboratory', 'Science Block', 42, ['Fume hood', 'Burners'], ['Eye-wash station', 'Fire extinguisher'], ['chem']),
  room('r_bio', 'Biology Lab', 'laboratory', 'Science Block', 40, ['Microscopes', 'Specimen cabinet'], ['Wash basins'], ['bio', 'chem']),
  room('r_comp', 'Computer Lab', 'laboratory', 'Library Block', 42, ['42 desktops', 'Projector'], ['Air conditioning'], ['cs']),
  room('r_hall', 'Multipurpose Hall', 'classroom', 'Sports Block', 120, ['PA system'], ['Sports equipment store'], ['pe']),
]

const classes: SchoolClass[] = [
  { id: 'c_9a', grade: '9', section: 'A', size: 38, classTeacherId: 't_sharma', homeRoomId: 'r_101' },
  { id: 'c_9b', grade: '9', section: 'B', size: 36, classTeacherId: 't_nair', homeRoomId: 'r_102' },
  { id: 'c_10a', grade: '10', section: 'A', size: 40, classTeacherId: 't_kumar', homeRoomId: 'r_103' },
  { id: 'c_10b', grade: '10', section: 'B', size: 37, classTeacherId: 't_fernandes', homeRoomId: 'r_201' },
  { id: 'c_11s', grade: '11', section: 'Science', size: 34, classTeacherId: 't_joshi', homeRoomId: 'r_202' },
  { id: 'c_12s', grade: '12', section: 'Science', size: 35, classTeacherId: 't_iyer', homeRoomId: 'r_203' },
]

const weeklyPlan: Array<[string, number]> = [
  ['math', 6],
  ['eng', 5],
  ['phy', 4],
  ['chem', 4],
  ['bio', 3],
  ['hin', 3],
  ['hist', 2],
  ['geo', 2],
  ['cs', 2],
  ['pe', 2],
]

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function generateSessions(): Session[] {
  const random = mulberry32(20261222)
  const sessions: Session[] = []
  const teacherBusy = new Set<string>()
  const roomBusy = new Set<string>()
  const classBusy = new Set<string>()
  const teacherDayLoad = new Map<string, number>()
  const labRooms: Record<string, string> = { phy: 'r_phy', chem: 'r_chem', bio: 'r_bio', cs: 'r_comp', pe: 'r_hall' }

  classes.forEach((schoolClass, classIndex) => {
    const slots = days.flatMap((day) => periods.map((p) => ({ day, periodId: p.id })))
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[slots[i], slots[j]] = [slots[j], slots[i]]
    }

    for (const [subjectId, count] of weeklyPlan) {
      const candidates = teachers.filter((t) => t.subjectIds.includes(subjectId))
      const assigned = candidates[classIndex % candidates.length]
      const subjectDays = new Set<Day>()
      for (let n = 0; n < count; n++) {
        const wantsLab = subjectId === 'cs' || subjectId === 'pe' || (labRooms[subjectId] && n === 0)
        const pick = slots.find(({ day, periodId }) => {
          const key = slotKey(day, periodId)
          if (classBusy.has(`${schoolClass.id}:${key}`)) return false
          if (teacherBusy.has(`${assigned.id}:${key}`)) return false
          if (assigned.unavailableSlots.includes(key)) return false
          if ((teacherDayLoad.get(`${assigned.id}:${day}`) ?? 0) >= assigned.maxPeriodsPerDay - 1) return false
          if (subjectDays.has(day) && count <= days.length) return false
          const roomId = wantsLab ? labRooms[subjectId] : schoolClass.homeRoomId!
          return !roomBusy.has(`${roomId}:${key}`)
        })
        if (!pick) continue
        const key = slotKey(pick.day, pick.periodId)
        const roomId = wantsLab ? labRooms[subjectId] : schoolClass.homeRoomId!
        classBusy.add(`${schoolClass.id}:${key}`)
        teacherBusy.add(`${assigned.id}:${key}`)
        roomBusy.add(`${roomId}:${key}`)
        teacherDayLoad.set(`${assigned.id}:${pick.day}`, (teacherDayLoad.get(`${assigned.id}:${pick.day}`) ?? 0) + 1)
        subjectDays.add(pick.day)
        sessions.push({
          id: `s_${schoolClass.id}_${key.replace(':', '_')}`,
          classId: schoolClass.id,
          subjectId,
          teacherId: assigned.id,
          roomId,
          day: pick.day,
          periodId: pick.periodId,
          status: 'scheduled',
          note: '',
        })
      }
    }
  })
  return sessions
}

export function createSeedState(): SchoolState {
  return {
    settings,
    subjects,
    teachers,
    rooms,
    classes,
    sessions: generateSessions(),
    disruptions: [
      {
        id: 'd_seed_lab',
        kind: 'room_unavailable',
        teacherId: null,
        roomId: 'r_chem',
        day: 'Wed',
        periodIds: [],
        reason: 'Gas line maintenance',
        description: 'Chemistry Lab closed on Wednesday for gas line maintenance.',
        source: 'manual',
        status: 'open',
        createdAt: '2026-12-21T04:30:00.000Z',
      },
    ],
    changeRequests: [],
    notices: [
      {
        id: 'n_seed_welcome',
        audience: 'all',
        title: 'Term timetable published',
        body: 'The weekly timetable for the winter term is now live. Please report any clashes to the timetable office.',
        classId: null,
        teacherId: null,
        changeRequestId: null,
        createdAt: '2026-12-20T03:30:00.000Z',
        read: false,
      },
    ],
  }
}
