// src/pages/teacher/MarkAttendancePage.tsx
import React, { useEffect, useState } from 'react';
import { Save, AlertCircle, ClipboardCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/common/Layout';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../contexts/AuthContext';
import { getDoc, doc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { getStudentsByClass, getStudentAttendanceByDate, submitStudentAttendance } from '../../firebase/firestore';
import { today, formatDate } from '../../utils/dateUtils';
import type { Teacher, Student, AttendanceStatus } from '../../types';
import clsx from 'clsx';

const STATUS_OPTIONS: AttendanceStatus[] = ['Present', 'Absent', 'Late', 'Leave'];

const statusConfig: Record<AttendanceStatus, { icon: string; selected: string; unselected: string }> = {
  Present: {
    icon: '✓',
    selected: 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-400',
    unselected: 'border-gray-200 dark:border-gray-700 text-gray-500 hover:border-emerald-400 hover:text-emerald-600',
  },
  Absent: {
    icon: '✗',
    selected: 'bg-rose-600 text-white border-rose-600 ring-2 ring-rose-400',
    unselected: 'border-gray-200 dark:border-gray-700 text-gray-500 hover:border-rose-400 hover:text-rose-600',
  },
  Late: {
    icon: '⏰',
    selected: 'bg-amber-500 text-white border-amber-500 ring-2 ring-amber-300',
    unselected: 'border-gray-200 dark:border-gray-700 text-gray-500 hover:border-amber-400 hover:text-amber-600',
  },
  Leave: {
    icon: '📋',
    selected: 'bg-indigo-600 text-white border-indigo-600 ring-2 ring-indigo-400',
    unselected: 'border-gray-200 dark:border-gray-700 text-gray-500 hover:border-indigo-400 hover:text-indigo-600',
  },
};

const MarkAttendancePage: React.FC = () => {
  const { user } = useAuth();
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [selectedClass, setSelectedClass] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<Map<string, AttendanceStatus>>(new Map());
  const [existingRecord, setExistingRecord] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const selectedDate = today();

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, 'teachers', user.uid)).then(snap => {
      if (snap.exists()) setTeacher(snap.data() as Teacher);
      setLoading(false);
    });
  }, [user]);

  useEffect(() => {
    if (!selectedClass) return;
    loadClassData();
  }, [selectedClass]);

  const loadClassData = async () => {
    setLoading(true);
    const [cls, section] = selectedClass.split('-');
    const [studs, existing] = await Promise.all([
      getStudentsByClass(cls, section),
      getStudentAttendanceByDate(cls, section, selectedDate),
    ]);

    studs.sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
    setStudents(studs);

    if (existing) {
      setExistingRecord(true);
      setAttendance(new Map(Object.entries(existing.attendanceRecords)));
    } else {
      setExistingRecord(false);
      // Default all to Present
      const map = new Map<string, AttendanceStatus>();
      studs.forEach(s => map.set(s.studentId, 'Present'));
      setAttendance(map);
    }
    setLoading(false);
  };

  const markAll = (status: AttendanceStatus) => {
    const map = new Map<string, AttendanceStatus>();
    students.forEach(s => map.set(s.studentId, status));
    setAttendance(map);
  };

  const handleMark = (studentId: string, status: AttendanceStatus) => {
    setAttendance(prev => new Map(prev).set(studentId, status));
  };

  const handleSubmit = async () => {
    if (!selectedClass || !user) return;
    const isToday = selectedDate === today();
    if (!isToday && existingRecord) {
      toast.error('Historical records cannot be edited');
      return;
    }

    setSaving(true);
    const [cls, section] = selectedClass.split('-');
    try {
      await submitStudentAttendance({
        class: cls,
        section,
        date: selectedDate,
        teacherId: user.uid,
        attendanceRecords: Object.fromEntries(attendance),
      });
      toast.success(`Attendance ${existingRecord ? 'updated' : 'submitted'} successfully!`);
      setExistingRecord(true);
    } catch { toast.error('Failed to submit attendance'); }
    finally { setSaving(false); }
  };

  const present = Array.from(attendance.values()).filter(v => v === 'Present').length;
  const absent = Array.from(attendance.values()).filter(v => v === 'Absent').length;
  const late = Array.from(attendance.values()).filter(v => v === 'Late').length;
  const leave = Array.from(attendance.values()).filter(v => v === 'Leave').length;

  if (loading && !teacher) return <Layout title="Mark Attendance"><LoadingSpinner className="mt-20" /></Layout>;

  return (
    <Layout title="Mark Attendance">
      <div className="space-y-5">
        {/* Date + class selector */}
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Date</label>
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2 text-sm text-gray-700 dark:text-gray-300">
              {formatDate(selectedDate)} (Today)
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Class</label>
            <select
              value={selectedClass}
              onChange={e => setSelectedClass(e.target.value)}
              className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Select class...</option>
              {(teacher?.assignedClasses || []).map(cls => (
                <option key={cls} value={cls}>{cls.split('-')[0]}</option>
              ))}
            </select>
          </div>
        </div>

        {existingRecord && (
          <div className="flex items-center gap-2 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 px-4 py-3 text-sm text-amber-700 dark:text-amber-400">
            <AlertCircle size={16} />
            Attendance already submitted. You can edit it (same-day only).
          </div>
        )}

        {selectedClass && !loading && (
          <>
            {/* Stats row */}
            <div className="flex flex-wrap gap-3">
              {[
                { label: 'Total', value: students.length, color: 'text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700' },
                { label: 'Present', value: present, color: 'text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/30' },
                { label: 'Absent', value: absent, color: 'text-rose-700 dark:text-rose-400 bg-rose-100 dark:bg-rose-900/30' },
                { label: 'Late', value: late, color: 'text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30' },
                { label: 'Leave', value: leave, color: 'text-indigo-700 dark:text-indigo-400 bg-indigo-100 dark:bg-indigo-900/30' },
              ].map(item => (
                <div key={item.label} className={`rounded-xl px-4 py-2 text-sm font-semibold ${item.color}`}>
                  {item.label}: {item.value}
                </div>
              ))}
              <div className="ml-auto flex gap-2 flex-wrap">
                {STATUS_OPTIONS.map(s => (
                  <button
                    key={s}
                    onClick={() => markAll(s)}
                    className="rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  >
                    All {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Student list */}
            <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
              {loading ? (
                <LoadingSpinner className="py-10" />
              ) : students.length === 0 ? (
                <div className="py-12 text-center text-sm text-gray-400">
                  No students found in Class {selectedClass.split('-')[0]}
                </div>
              ) : (
                <>
                  <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/30 grid grid-cols-12 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    <span className="col-span-1">#</span>
                    <span className="col-span-1">Roll</span>
                    <span className="col-span-4">Name</span>
                    <span className="col-span-6">Attendance</span>
                  </div>
                  <div className="divide-y divide-gray-100 dark:divide-gray-700">
                    {students.map((student, idx) => {
                      const current = attendance.get(student.studentId) || 'Present';
                      return (
                        <div
                          key={student.studentId}
                          className={clsx(
                            'grid grid-cols-12 items-center px-5 py-3 transition-colors',
                            current === 'Present' && 'bg-emerald-50/50 dark:bg-emerald-900/5',
                            current === 'Absent' && 'bg-rose-50/50 dark:bg-rose-900/5',
                            current === 'Late' && 'bg-amber-50/50 dark:bg-amber-900/5',
                            current === 'Leave' && 'bg-indigo-50/50 dark:bg-indigo-900/5',
                          )}
                        >
                          <span className="col-span-1 text-xs text-gray-400">{idx + 1}</span>
                          <span className="col-span-1 text-xs font-mono text-gray-500">{student.rollNumber}</span>
                          <span className="col-span-4 text-sm font-medium text-gray-900 dark:text-white">{student.name}</span>
                          <div className="col-span-6 flex gap-2 flex-wrap">
                            {STATUS_OPTIONS.map(status => (
                              <button
                                key={status}
                                onClick={() => handleMark(student.studentId, status)}
                                className={clsx(
                                  'rounded-lg px-3 py-1 text-xs font-medium border transition-all',
                                  current === status
                                    ? statusConfig[status].selected
                                    : statusConfig[status].unselected
                                )}
                              >
                                {statusConfig[status].icon} {status}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="p-4 border-t border-gray-100 dark:border-gray-700">
                    <button
                      onClick={handleSubmit}
                      disabled={saving}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors disabled:opacity-60 shadow"
                    >
                      {saving ? (
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      ) : (
                        <Save size={16} />
                      )}
                      {saving ? 'Submitting...' : existingRecord ? 'Update Attendance' : 'Submit Attendance'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {!selectedClass && teacher && (
          <div className="rounded-2xl bg-white dark:bg-gray-800 border border-dashed border-gray-300 dark:border-gray-600 p-12 text-center">
            <ClipboardCheck size={40} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Select a class above to start marking attendance</p>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default MarkAttendancePage;
