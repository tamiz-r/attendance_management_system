// src/firebase/firestore.ts
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  writeBatch,
  QueryConstraint,
} from 'firebase/firestore';
import { db } from './config';
import type {
  Teacher,
  Student,
  TeacherAttendance,
  StudentAttendance,
  AuditLog,
  AttendanceStatus,
  StudentMarks,
} from '../types';

// ─── Generic helpers ────────────────────────────────────────────────────────

const toDate = (v: unknown): Date =>
  v instanceof Timestamp ? v.toDate() : v instanceof Date ? v : new Date();

// ─── Teachers ────────────────────────────────────────────────────────────────

export const getTeachers = async (): Promise<Teacher[]> => {
  const snap = await getDocs(collection(db, 'teachers'));
  return snap.docs.map((d) => ({ ...(d.data() as Teacher) }));
};

export const subscribeTeachers = (cb: (t: Teacher[]) => void) =>
  onSnapshot(collection(db, 'teachers'), (snap) =>
    cb(snap.docs.map((d) => d.data() as Teacher))
  );

export const addTeacher = async (teacher: Omit<Teacher, 'teacherId'> & { teacherId: string }) => {
  await setDoc(doc(db, 'teachers', teacher.teacherId), teacher);
  await addAuditLog('ADD_TEACHER', teacher.teacherId, `Added teacher ${teacher.name}`);
};

export const updateTeacher = async (teacherId: string, data: Partial<Teacher>) => {
  await setDoc(doc(db, 'teachers', teacherId), { ...data, teacherId }, { merge: true });
  await addAuditLog('UPDATE_TEACHER', teacherId, `Updated teacher ${teacherId}`);
};

export const deleteTeacher = async (teacherId: string) => {
  await deleteDoc(doc(db, 'teachers', teacherId));
  await deleteDoc(doc(db, 'users', teacherId));
  await addAuditLog('DELETE_TEACHER', teacherId, `Deleted teacher ${teacherId}`);
};

// ─── Students ────────────────────────────────────────────────────────────────

export const getStudents = async (): Promise<Student[]> => {
  const snap = await getDocs(collection(db, 'students'));
  return snap.docs.map((d) => ({ ...(d.data() as Student) }));
};

export const subscribeStudents = (cb: (s: Student[]) => void) =>
  onSnapshot(collection(db, 'students'), (snap) =>
    cb(snap.docs.map((d) => d.data() as Student))
  );

export const addStudent = async (student: Omit<Student, 'studentId'> & { studentId?: string }) => {
  const ref = doc(collection(db, 'students'));
  const id = student.studentId || ref.id;
  await setDoc(doc(db, 'students', id), { ...student, studentId: id });
  await addAuditLog('ADD_STUDENT', id, `Added student ${student.name}`);
  return id;
};

export const addStudentsBatch = async (students: Omit<Student, 'studentId'>[]) => {
  const batch = writeBatch(db);
  students.forEach((s) => {
    const ref = doc(collection(db, 'students'));
    batch.set(ref, { ...s, studentId: ref.id });
  });
  await batch.commit();
};

export const updateStudent = async (studentId: string, data: Partial<Student>) => {
  await updateDoc(doc(db, 'students', studentId), data as Record<string, unknown>);
  await addAuditLog('UPDATE_STUDENT', studentId, `Updated student ${studentId}`);
};

export const deleteStudent = async (studentId: string) => {
  await deleteDoc(doc(db, 'students', studentId));
  await deleteDoc(doc(db, 'users', studentId));
  await addAuditLog('DELETE_STUDENT', studentId, `Deleted student ${studentId}`);
};

export const getStudentsByClass = async (cls: string, section: string): Promise<Student[]> => {
  const q = query(
    collection(db, 'students'),
    where('class', '==', cls),
    where('section', '==', section)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as Student);
};

// ─── Teacher Attendance ──────────────────────────────────────────────────────

export const markTeacherAttendance = async (data: TeacherAttendance) => {
  const docId = `${data.teacherId}_${data.date}`;
  await setDoc(doc(db, 'teacherAttendance', docId), data);
  await addAuditLog('TEACHER_ATTENDANCE', data.teacherId, `Marked ${data.status} for ${data.date}`);
};

export const getTeacherAttendance = async (
  teacherId?: string,
  startDate?: string,
  endDate?: string
): Promise<TeacherAttendance[]> => {
  const constraints: QueryConstraint[] = [];
  if (teacherId) constraints.push(where('teacherId', '==', teacherId));
  if (startDate) constraints.push(where('date', '>=', startDate));
  if (endDate) constraints.push(where('date', '<=', endDate));

  const q = query(collection(db, 'teacherAttendance'), ...constraints);
  const snap = await getDocs(q);
  const results = snap.docs.map((d) => ({ id: d.id, ...(d.data() as TeacherAttendance) }));
  return results.sort((a, b) => b.date.localeCompare(a.date));
};

export const subscribeTeacherAttendanceToday = (
  date: string,
  cb: (records: TeacherAttendance[]) => void
) => {
  const q = query(collection(db, 'teacherAttendance'), where('date', '==', date));
  return onSnapshot(q, (snap) =>
    cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as TeacherAttendance) })))
  );
};

// ─── Student Attendance ──────────────────────────────────────────────────────

export const submitStudentAttendance = async (data: StudentAttendance) => {
  const docId = `${data.class}-${data.section}-${data.date}`;
  const existing = await getDoc(doc(db, 'studentAttendance', docId));
  if (existing.exists()) {
    await updateDoc(doc(db, 'studentAttendance', docId), {
      attendanceRecords: data.attendanceRecords,
      lastEditedAt: serverTimestamp(),
    });
  } else {
    await setDoc(doc(db, 'studentAttendance', docId), {
      ...data,
      submittedAt: serverTimestamp(),
    });
  }
  await addAuditLog(
    'STUDENT_ATTENDANCE',
    docId,
    `Attendance for ${data.class}-${data.section} on ${data.date}`
  );
};

export const getStudentAttendance = async (
  cls?: string,
  section?: string,
  startDate?: string,
  endDate?: string
): Promise<StudentAttendance[]> => {
  const constraints: QueryConstraint[] = [];
  if (cls) constraints.push(where('class', '==', cls));
  if (section) constraints.push(where('section', '==', section));
  if (startDate) constraints.push(where('date', '>=', startDate));
  if (endDate) constraints.push(where('date', '<=', endDate));

  const q = query(collection(db, 'studentAttendance'), ...constraints);
  const snap = await getDocs(q);
  const results = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as StudentAttendance),
    submittedAt: toDate(d.data().submittedAt),
  }));
  return results.sort((a, b) => b.date.localeCompare(a.date));
};

export const getStudentAttendanceByDate = async (
  cls: string,
  section: string,
  date: string
): Promise<StudentAttendance | null> => {
  const docId = `${cls}-${section}-${date}`;
  const snap = await getDoc(doc(db, 'studentAttendance', docId));
  if (snap.exists()) return { id: snap.id, ...(snap.data() as StudentAttendance) };
  return null;
};

export const getStudentAttendanceById = async (
  studentId: string,
  cls: string,
  section: string
): Promise<{ date: string; status: AttendanceStatus }[]> => {
  const q = query(
    collection(db, 'studentAttendance'),
    where('class', '==', cls),
    where('section', '==', section)
  );
  const snap = await getDocs(q);
  const result: { date: string; status: AttendanceStatus }[] = [];
  snap.docs.forEach((d) => {
    const data = d.data() as StudentAttendance;
    const status = data.attendanceRecords?.[studentId];
    if (status) {
      result.push({ date: data.date, status });
    }
  });
  return result.sort((a, b) => b.date.localeCompare(a.date));
};

export const subscribeStudentAttendanceToday = (
  date: string,
  cb: (records: StudentAttendance[]) => void
) => {
  const q = query(collection(db, 'studentAttendance'), where('date', '==', date));
  return onSnapshot(q, (snap) =>
    cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as StudentAttendance) })))
  );
};

// ─── Audit Logs ──────────────────────────────────────────────────────────────

export const addAuditLog = async (
  action: string,
  targetId: string,
  details: string
): Promise<void> => {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      action,
      performedBy: 'system',
      targetId,
      details,
      timestamp: serverTimestamp(),
    });
  } catch {
    // Non-critical, silently fail
  }
};

export const getAuditLogs = async (): Promise<AuditLog[]> => {
  const q = query(collection(db, 'auditLogs'), orderBy('timestamp', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      action: (data.action as string) || '',
      details: (data.details as string) || '',
      performedBy: (data.performedBy as string) || 'system',
      targetId: (data.targetId as string) || '',
      timestamp: toDate(data.timestamp),
    };
  });
};

export const deleteAuditLog = async (logId: string): Promise<void> => {
  await deleteDoc(doc(db, 'auditLogs', logId));
};

export const clearAuditLogs = async (): Promise<void> => {
  const snap = await getDocs(query(collection(db, 'auditLogs')));
  const docs = snap.docs;
  // Process deletion in batches of 500
  for (let i = 0; i < docs.length; i += 500) {
    const batch = writeBatch(db);
    const chunk = docs.slice(i, i + 500);
    chunk.forEach((d) => {
      batch.delete(d.ref);
    });
    await batch.commit();
  }
};

// ─── Student Marks ────────────────────────────────────────────────────────────

export const getStudentMarks = async (
  cls?: string,
  section?: string,
  subject?: string
): Promise<StudentMarks[]> => {
  const constraints: QueryConstraint[] = [];
  if (cls) constraints.push(where('class', '==', cls));
  if (section) constraints.push(where('section', '==', section));
  if (subject) constraints.push(where('subject', '==', subject));

  const q = query(collection(db, 'studentMarks'), ...constraints);
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      ...(data as Omit<StudentMarks, 'id' | 'submittedAt' | 'lastEditedAt'>),
      submittedAt: data.submittedAt ? toDate(data.submittedAt) : undefined,
      lastEditedAt: data.lastEditedAt ? toDate(data.lastEditedAt) : undefined,
    };
  });
};

export const subscribeStudentMarks = (cb: (m: StudentMarks[]) => void) => {
  const q = collection(db, 'studentMarks');
  return onSnapshot(q, (snap) =>
    cb(
      snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ...(data as Omit<StudentMarks, 'id' | 'submittedAt' | 'lastEditedAt'>),
          submittedAt: data.submittedAt ? toDate(data.submittedAt) : undefined,
          lastEditedAt: data.lastEditedAt ? toDate(data.lastEditedAt) : undefined,
        };
      })
    )
  );
};

export const submitStudentMarks = async (data: Omit<StudentMarks, 'id' | 'submittedAt' | 'lastEditedAt'>) => {
  const docId = `${data.class}-${data.section}-${data.subject}-${data.examName}`.toLowerCase().replace(/[^a-z0-9]/g, '_');
  const docRef = doc(db, 'studentMarks', docId);
  const existing = await getDoc(docRef);
  if (existing.exists()) {
    await updateDoc(docRef, {
      ...data,
      lastEditedAt: serverTimestamp(),
    });
  } else {
    await setDoc(docRef, {
      ...data,
      submittedAt: serverTimestamp(),
    });
  }
  await addAuditLog('SUBMIT_MARKS', docId, `Submitted marks for Class ${data.class}-${data.section}, Subject: ${data.subject}, Exam: ${data.examName}`);
  return docId;
};

export const deleteStudentMarks = async (marksId: string) => {
  await deleteDoc(doc(db, 'studentMarks', marksId));
  await addAuditLog('DELETE_MARKS', marksId, `Deleted marks record: ${marksId}`);
};

