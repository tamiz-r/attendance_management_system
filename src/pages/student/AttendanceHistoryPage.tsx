// src/pages/student/AttendanceHistoryPage.tsx
import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import Layout from '../../components/common/Layout';
import DataTable from '../../components/common/DataTable';
import type { Column } from '../../components/common/DataTable';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../contexts/AuthContext';
import { getDoc, doc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { getStudentAttendanceById } from '../../firebase/firestore';
import { formatDate, MONTHS } from '../../utils/dateUtils';
import { exportToPDF, exportToExcel } from '../../utils/exportUtils';
import type { Student, AttendanceStatus } from '../../types';
import clsx from 'clsx';

type AttRecord = { date: string; status: AttendanceStatus };

const statusColors: Partial<Record<AttendanceStatus, string>> & Record<string, string> = {
  Present: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  Absent: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
  Late: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  Leave: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
};

const AttendanceHistoryPage: React.FC = () => {
  const { user } = useAuth();
  const [student, setStudent] = useState<Student | null>(null);
  const [allRecords, setAllRecords] = useState<AttRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [monthFilter, setMonthFilter] = useState<number | ''>('');

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      try {
        const stuSnap = await getDoc(doc(db, 'students', user.uid));
        if (stuSnap.exists()) {
          const s = stuSnap.data() as Student;
          setStudent(s);
          const att = await getStudentAttendanceById(s.studentId, s.class, s.section) as AttRecord[];
          setAllRecords(att);
        } else if (user.email) {
          const q = query(collection(db, 'students'), where('parentEmail', '==', user.email));
          const querySnap = await getDocs(q);
          if (!querySnap.empty) {
            const s = querySnap.docs[0].data() as Student;
            setStudent(s);
            const att = await getStudentAttendanceById(s.studentId, s.class, s.section) as AttRecord[];
            setAllRecords(att);
          }
        }
      } catch (err) {
        console.error('Error loading attendance history:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

  const filtered: AttRecord[] = monthFilter !== ''
    ? allRecords.filter(r => {
        const parts = r.date.split('-');
        return parts.length === 3 && (parseInt(parts[1], 10) - 1) === monthFilter;
      })
    : allRecords;

  const present = filtered.filter(r => r.status === 'Present').length;
  const absent = filtered.filter(r => r.status === 'Absent').length;
  const late = filtered.filter(r => r.status === 'Late').length;
  const leave = filtered.filter(r => r.status === 'Leave').length;
  const total = filtered.length;
  const pct = total > 0 ? Math.round((present / total) * 100) : 0;

  const handleExportPDF = () => {
    exportToPDF(
      `My Attendance ${student?.name}`,
      ['Date', 'Status'],
      filtered.map(r => [formatDate(r.date), r.status])
    );
  };

  const handleExportExcel = () => {
    exportToExcel(
      `My Attendance ${student?.name}`,
      ['Date', 'Status'],
      filtered.map(r => [formatDate(r.date), r.status])
    );
  };

  const columns: Column<{ date: string; status: string }>[] = [
    { key: 'date', label: 'Date', sortable: true, render: r => formatDate(String(r.date)) },
    {
      key: 'status', label: 'Status',
      render: r => (
        <span className={clsx('rounded-full px-3 py-0.5 text-xs font-medium', statusColors[r.status as AttendanceStatus] || '')}>
          {String(r.status)}
        </span>
      ),
    },
  ];

  if (loading) return <Layout title="Attendance History"><LoadingSpinner className="mt-20" /></Layout>;

  return (
    <Layout title="Attendance History">
      <div className="space-y-5">
        {/* Controls */}
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Filter by Month</label>
            <select
              value={monthFilter}
              onChange={e => setMonthFilter(e.target.value === '' ? '' : parseInt(e.target.value))}
              className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Months</option>
              {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
            </select>
          </div>
          <div className="ml-auto flex gap-2">
            <button onClick={handleExportPDF} className="flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-700 px-3 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">
              <Download size={14} /> PDF
            </button>
            <button onClick={handleExportExcel} className="flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-700 px-3 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">
              PDF Excel
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Total Days', value: total, color: 'text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-gray-700' },
            { label: 'Attendance', value: `${pct}%`, color: 'text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/30' },
            { label: 'Present', value: present, color: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20' },
            { label: 'Absent', value: absent, color: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20' },
            { label: 'Late+Leave', value: late + leave, color: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20' },
          ].map(item => (
            <div key={item.label} className={`rounded-xl p-3 text-center ${item.color}`}>
              <p className="text-xl font-bold">{item.value}</p>
              <p className="text-xs mt-0.5 opacity-80">{item.label}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
          <DataTable
            columns={columns as Column<{ date: string; status: string }>[]} 
            data={filtered as unknown as { date: string; status: string }[]}
            searchable
            searchPlaceholder="Search records..."
            emptyMessage="No attendance records found."
          />
        </div>
      </div>
    </Layout>
  );
};

export default AttendanceHistoryPage;
