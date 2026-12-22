# ClassRescue — Project Specification

## 1. Project Overview
ClassRescue is an intelligent school timetable management platform that helps schools handle unexpected teacher absences, classroom unavailability, laboratory disruptions and timetable conflicts.

## 2. Main Users
- School administrators
- Teachers
- Students

## 3. Main Modules

### Dashboard
- Overview of teachers, classes, rooms and laboratories.
- Today's timetable.
- Recent disruptions.
- Pending approvals.

### Teacher Management
- Add, edit and delete teachers.
- Assign subjects and qualifications.
- Manage availability and free periods.
- Mark teachers absent.

### Classroom Management
- Add, edit and delete classrooms and laboratories.
- Manage capacity, equipment and facilities.
- Track room availability.

### Class Management
- Add and manage classes and sections.
- Maintain class schedules.

### Timetable Management
- Weekly timetable.
- Filter by teacher, class and room.
- Add and edit sessions.
- Detect timetable clashes.

### Smart Rescue Assistant
- Understand disruption requests written in natural language.
- Identify affected sessions.
- Suggest suitable replacements.
- Explain each suggestion.
- Validate all changes.
- Ask for approval before applying changes.

### History and Notifications
- Maintain change history.
- Allow undo of the latest approved change.
- Generate student and teacher notices.
- Export timetable data.

## 4. Technical Direction
- React and TypeScript frontend.
- Responsive design.
- Vercel deployment.
- Shared and consistent data models.
- Backend and frontend kept separate.
- Database support planned for multiple users.
- Rule-based scheduling must work without AI API keys.
- Future AI API integration must use secure server-side configuration.

## 5. Design Direction
- Modern, friendly and professional.
- Simple enough for non-technical school staff.
- Interactive components.
- Consistent colors, typography and spacing.
- Responsive desktop and mobile layouts.
- Clear error, loading and success states.

## 6. Important Development Rules
- Do not remove required features.
- Do not hardcode teacher, classroom or class limits.
- Do not expose API keys in frontend code.
- Do not create separate disconnected applications.
- Use reusable components.
- Validate teacher, class and room conflicts.
- Keep GitHub as the central source of truth.

## 7. Project Goal
Deliver one complete, working ClassRescue application where all modules work together.
