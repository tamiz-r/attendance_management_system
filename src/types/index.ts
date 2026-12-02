export type UserRole = 'admin' | 'teacher' | 'student';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Leave';

export interface User {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: Date;
}

export interface Teacher {
  teacherId: string;
  name: string;
  email: string;
  subject: string;
  assignedClasses: string[]; // e.g. ["10-A", "9-B"]
  phone?: string;
}

export interface Student {
  studentId: string;
  name: string;
  rollNumber: string;
  class: string;
  section: string;
  parentEmail?: string;
}

export interface TeacherAttendance {
  id?: string;
  teacherId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  markedBy: string;
}

export type AttendanceRecord = Record<string, AttendanceStatus>;

export interface StudentAttendance {
  id?: string;
  class: string;
  section: string;
  date: string; // YYYY-MM-DD
  teacherId: string;
  attendanceRecords: AttendanceRecord;
  submittedAt?: Date;
  lastEditedAt?: Date;
}

export interface AuditLog {
  id?: string;
  action: string;
  performedBy: string;
  targetId?: string;
  timestamp: Date;
  details: string;
}

export interface DashboardStats {
  totalTeachers: number;
  totalStudents: number;
  presentTeachersToday: number;
  presentStudentsToday: number;
  teacherAttendancePercent: number;
  studentAttendancePercent: number;
}

export interface ChartData {
  name: string;
  present: number;
  absent: number;
  late: number;
  leave: number;
}

export interface StudentMarks {
  id?: string;
  class: string;
  section: string;
  subject: string;
  examName: string;
  maxMarks: number;
  marksRecords: Record<string, number>; // studentId -> marks
  teacherId: string;
  addedBy: string;
  date: string; // YYYY-MM-DD
  submittedAt?: Date;
  lastEditedAt?: Date;
}


