// src/pages/student/StudentDashboard.tsx
import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle, XCircle, Clock, Calendar } from 'lucide-react';
import Layout from '../../components/common/Layout';
import StatCard from '../../components/common/StatCard';
import { AttendancePieChart } from '../../components/common/AttendanceChart';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../contexts/AuthContext';
import { getDoc, doc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { getStudentAttendanceById } from '../../firebase/firestore';
import { today, formatDate, MONTHS } from '../../utils/dateUtils';
import type { Student, AttendanceStatus } from '../../types';
import clsx from 'clsx';

type Summary = { date: string; status: AttendanceStatus };

const statusDot: Record<AttendanceStatus, string> = {
  Present: 'bg-emerald-500',
  Absent: 'bg-rose-500',
  Late: 'bg-amber-400',
  Leave: 'bg-indigo-500',
};

const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const [student, setStudent] = useState<Student | null>(null);
  const [records, setRecords] = useState<Summary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      try {
        // Look up student by matching uid (if student record exists)
        const stuSnap = await getDoc(doc(db, 'students', user.uid));
        if (stuSnap.exists()) {
          const s = stuSnap.data() as Student;
          setStudent(s);
          const att = await getStudentAttendanceById(s.studentId, s.class, s.section);
          setRecords(att);
        } else if (user.email) {
          const q = query(collection(db, 'students'), where('parentEmail', '==', user.email));
          const querySnap = await getDocs(q);
          if (!querySnap.empty) {
            const s = querySnap.docs[0].data() as Student;
            setStudent(s);
            const att = await getStudentAttendanceById(s.studentId, s.class, s.section);
            setRecords(att);
          }
        }
      } catch (err) {
        console.error('Error loading student dashboard:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

  const currentYear = new Date().getFullYear();
  const monthRecords = records.filter(r => {
    const parts = r.date.split('-');
    if (parts.length !== 3) return false;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1; // 0-indexed
    return month === selectedMonth && year === currentYear;
  });

  const present = records.filter(r => r.status === 'Present').length;
  const absent = records.filter(r => r.status === 'Absent').length;
  const late = records.filter(r => r.status === 'Late').length;
  const leave = records.filter(r => r.status === 'Leave').length;
  const total = records.length;
  const pct = total > 0 ? Math.round((present / total) * 100) : 0;

  if (loading) return <Layout title="Student Dashboard"><LoadingSpinner className="mt-20" /></Layout>;

  return (
    <Layout title="My Attendance">
      <div className="space-y-6">
        {/* Welcome */}
        <div className="rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 p-5 text-white shadow-lg shadow-amber-500/20">
          <p className="text-sm font-medium text-amber-100">Good to see you,</p>
          <h2 className="text-2xl font-bold">{student?.name || user?.name}</h2>
          {student && (
            <p className="text-sm text-amber-200 mt-0.5">Roll: {student.rollNumber} • Class {student.class}-{student.section}</p>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Attendance %" value={`${pct}%`} icon={BookOpen} color="emerald" subtitle="Overall" />
          <StatCard title="Present Days" value={present} icon={CheckCircle} color="cyan" />
          <StatCard title="Absent Days" value={absent} icon={XCircle} color="rose" />
          <StatCard title="Late / Leave" value={late + leave} icon={Clock} color="amber" />
        </div>

        {/* Charts and calendar */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <AttendancePieChart present={present} absent={absent} late={late} leave={leave} title="Overall Attendance Breakdown" />

          {/* Monthly calendar */}
          <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2">
                <Calendar size={16} className="text-amber-500" />
                Monthly View
              </h3>
              <select
                value={selectedMonth}
                onChange={e => setSelectedMonth(parseInt(e.target.value))}
                className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-1 text-xs text-gray-700 dark:text-gray-300 outline-none"
              >
                {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {['S','M','T','W','T','F','S'].map((d, i) => (
                <div key={i} className="text-xs font-semibold text-gray-400 py-1">{d}</div>
              ))}
              {(() => {
                const firstDay = new Date(currentYear, selectedMonth, 1).getDay();
                const daysInMonth = new Date(currentYear, selectedMonth + 1, 0).getDate();
                const cells = [];
                for (let i = 0; i < firstDay; i++) cells.push(<div key={`e${i}`} />);
                for (let d = 1; d <= daysInMonth; d++) {
                  const dateStr = `${currentYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                  const rec = monthRecords.find(r => r.date === dateStr);
                  cells.push(
                    <div
                      key={d}
                      title={rec ? rec.status : ''}
                      className={clsx(
                        'rounded-lg py-1 text-xs font-medium transition-all',
                        rec ? `${statusDot[rec.status]} text-white shadow-sm` : 'text-gray-400 dark:text-gray-600',
                        dateStr === today() && !rec && 'ring-2 ring-indigo-400'
                      )}
                    >
                      {d}
                    </div>
                  );
                }
                return cells;
              })()}
            </div>

            <div className="mt-3 flex flex-wrap gap-3">
              {[
                { label: 'Present', color: 'bg-emerald-500' },
                { label: 'Absent', color: 'bg-rose-500' },
                { label: 'Late', color: 'bg-amber-400' },
                { label: 'Leave', color: 'bg-indigo-500' },
              ].map(item => (
                <div key={item.label} className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                  <div className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                  {item.label}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent records */}
        <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">Recent Attendance</h3>
          {records.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">No attendance records available.</p>
          ) : (
            <div className="space-y-2">
              {records.slice(0, 10).map(r => (
                <div key={r.date} className="flex items-center justify-between rounded-xl px-4 py-2.5 bg-gray-50 dark:bg-gray-700/30">
                  <span className="text-sm text-gray-700 dark:text-gray-300">{formatDate(r.date)}</span>
                  <span className={clsx('rounded-full px-3 py-0.5 text-xs font-medium',
                    r.status === 'Present' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                    r.status === 'Absent' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400' :
                    r.status === 'Late' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                    'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                  )}>
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default StudentDashboard;
