// src/pages/teacher/TeacherDashboard.tsx
import React, { useEffect, useState } from 'react';
import { BookOpen, Users, ClipboardCheck, CalendarCheck } from 'lucide-react';
import Layout from '../../components/common/Layout';
import StatCard from '../../components/common/StatCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../contexts/AuthContext';
import { getDoc, doc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { getStudentsByClass, getStudentAttendanceByDate } from '../../firebase/firestore';
import { today, formatDate } from '../../utils/dateUtils';
import type { Teacher } from '../../types';
import clsx from 'clsx';
import { useNavigate } from 'react-router-dom';

const TeacherDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [classStats, setClassStats] = useState<{ cls: string; total: number; submitted: boolean }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const snap = await getDoc(doc(db, 'teachers', user.uid));
      if (!snap.exists()) { setLoading(false); return; }
      const t = snap.data() as Teacher;
      setTeacher(t);

      const stats = await Promise.all(
        (t.assignedClasses || []).map(async (cls) => {
          const [c, s] = cls.split('-');
          const students = await getStudentsByClass(c, s);
          const att = await getStudentAttendanceByDate(c, s, today());
          return { cls, total: students.length, submitted: att !== null };
        })
      );
      setClassStats(stats);
      setLoading(false);
    };
    load();
  }, [user]);

  const submitted = classStats.filter(c => c.submitted).length;
  const pending = classStats.filter(c => !c.submitted).length;
  const totalStudents = classStats.reduce((a, b) => a + b.total, 0);

  if (loading) return <Layout title="Teacher Dashboard"><LoadingSpinner className="mt-20" /></Layout>;

  return (
    <Layout title="Teacher Dashboard">
      <div className="space-y-6">
        {/* Welcome banner */}
        <div className="rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 p-5 text-white shadow-lg shadow-emerald-600/20">
          <p className="text-sm font-medium text-emerald-100">Welcome back,</p>
          <h2 className="text-2xl font-bold">{teacher?.name || user?.name}</h2>
          <p className="text-sm text-emerald-200 mt-0.5">{teacher?.subject} Teacher • {formatDate(today())}</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Assigned Classes" value={classStats.length} icon={BookOpen} color="emerald" />
          <StatCard title="Total Students" value={totalStudents} icon={Users} color="indigo" />
          <StatCard title="Submitted Today" value={submitted} icon={ClipboardCheck} color="cyan" />
          <StatCard title="Pending Today" value={pending} icon={CalendarCheck} color="amber" />
        </div>

        {/* Classes list */}
        <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">My Classes — Attendance Status</h3>
          {classStats.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-sm text-gray-400">No classes assigned yet.</p>
              <p className="text-xs text-gray-400 mt-1">Contact your principal to get classes assigned.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {classStats.map(({ cls, total, submitted }) => (
                <div
                  key={cls}
                  className={clsx(
                    'flex items-center justify-between rounded-xl p-4 border transition-colors cursor-pointer',
                    submitted
                      ? 'bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800'
                      : 'bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800 hover:border-amber-400'
                  )}
                  onClick={() => navigate('/teacher/mark')}
                >
                  <div className="flex items-center gap-3">
                    <div className={clsx('flex h-10 w-10 items-center justify-center rounded-xl font-bold text-sm',
                      submitted ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
                    )}>
                      {cls}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">Class {cls}</p>
                      <p className="text-xs text-gray-500">{total} students</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={clsx('rounded-full px-3 py-1 text-xs font-medium',
                      submitted
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                    )}>
                      {submitted ? '✓ Submitted' : '⏳ Pending'}
                    </span>
                    {!submitted && (
                      <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Mark now →</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default TeacherDashboard;
