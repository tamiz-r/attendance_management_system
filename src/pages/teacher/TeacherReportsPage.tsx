// src/pages/teacher/TeacherReportsPage.tsx
import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import Layout from '../../components/common/Layout';
import { AttendanceBarChart } from '../../components/common/AttendanceChart';
import DataTable from '../../components/common/DataTable';
import type { Column } from '../../components/common/DataTable';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../contexts/AuthContext';
import { getDoc, doc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { getStudentAttendance } from '../../firebase/firestore';
import { today, formatDate } from '../../utils/dateUtils';
import { exportToPDF, exportToExcel } from '../../utils/exportUtils';
import type { Teacher, StudentAttendance, AttendanceStatus, ChartData } from '../../types';
import clsx from 'clsx';

const statusColors: Record<AttendanceStatus, string> = {
  Present: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  Absent: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
  Late: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  Leave: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
};

type Period = 'daily' | 'weekly' | 'monthly';

const TeacherReportsPage: React.FC = () => {
  const { user } = useAuth();
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [selectedClass, setSelectedClass] = useState('');
  const [period, setPeriod] = useState<Period>('weekly');
  const [records, setRecords] = useState<StudentAttendance[]>([]);
  const [chartData, setChartData] = useState<ChartData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, 'teachers', user.uid)).then(snap => {
      if (snap.exists()) {
        const t = snap.data() as Teacher;
        setTeacher(t);
        if (t.assignedClasses?.[0]) setSelectedClass(t.assignedClasses[0]);
      }
      setLoading(false);
    });
  }, [user]);

  useEffect(() => {
    if (!selectedClass) return;
    loadReportData();
  }, [selectedClass, period]);

  const loadReportData = async () => {
    setLoading(true);
    const [cls, section] = selectedClass.split('-');
    let startDate: string;

    if (period === 'daily') {
      startDate = today();
    } else if (period === 'weekly') {
      const d = new Date(); d.setDate(d.getDate() - 7);
      startDate = d.toISOString().split('T')[0];
    } else {
      const d = new Date(); d.setDate(1);
      startDate = d.toISOString().split('T')[0];
    }

    const data = await getStudentAttendance(cls, section, startDate, today());
    setRecords(data);

    const chart: ChartData[] = data.map(r => {
      const vals = Object.values(r.attendanceRecords) as AttendanceStatus[];
      return {
        name: formatDate(r.date).split(' ')[0],
        present: vals.filter(v => v === 'Present').length,
        absent: vals.filter(v => v === 'Absent').length,
        late: vals.filter(v => v === 'Late').length,
        leave: vals.filter(v => v === 'Leave').length,
      };
    }).reverse();
    setChartData(chart);
    setLoading(false);
  };

  const flatRows: { date: string; studentId: string; status: string }[] = records.flatMap(r =>
    Object.entries(r.attendanceRecords).map(([studentId, status]) => ({
      date: r.date,
      studentId,
      status: status as string,
    }))
  );

  const handleExportPDF = () => {
    exportToPDF(`Report - ${selectedClass} - ${period}`,
      ['Date', 'Student ID', 'Status'],
      flatRows.map(r => [r.date, r.studentId, r.status])
    );
  };

  const handleExportExcel = () => {
    exportToExcel(`Report - ${selectedClass} - ${period}`,
      ['Date', 'Student ID', 'Status'],
      flatRows.map(r => [r.date, r.studentId, r.status])
    );
  };

  const columns: Column<{ date: string; studentId: string; status: string }>[] = [
    { key: 'date', label: 'Date', sortable: true, render: r => formatDate(String(r.date)) },
    { key: 'studentId', label: 'Student ID' },
    {
      key: 'status', label: 'Status',
      render: r => (
        <span className={clsx('rounded-full px-2.5 py-0.5 text-xs font-medium', statusColors[r.status as AttendanceStatus] || '')}>
          {String(r.status)}
        </span>
      ),
    },
  ];

  if (!teacher && loading) return <Layout title="Reports"><LoadingSpinner className="mt-20" /></Layout>;

  return (
    <Layout title="Attendance Reports">
      <div className="space-y-5">
        {/* Controls */}
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Class</label>
            <select value={selectedClass} onChange={e => setSelectedClass(e.target.value)}
              className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500">
              {(teacher?.assignedClasses || []).map(cls => <option key={cls}>{cls}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Period</label>
            <div className="flex gap-1 rounded-xl bg-gray-100 dark:bg-gray-800 p-1">
              {(['daily', 'weekly', 'monthly'] as Period[]).map(p => (
                <button key={p} onClick={() => setPeriod(p)}
                  className={clsx('rounded-lg px-3 py-1 text-xs font-medium capitalize transition-colors',
                    period === p ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                  )}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="ml-auto flex gap-2">
            <button onClick={handleExportPDF} className="flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-700 px-3 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">
              <Download size={14} /> PDF
            </button>
            <button onClick={handleExportExcel} className="flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-700 px-3 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">
              <FileSpreadsheet size={14} /> Excel
            </button>
          </div>
        </div>

        {loading ? <LoadingSpinner className="py-20" /> : (
          <>
            {chartData.length > 0 && (
              <AttendanceBarChart data={chartData} title={`Class ${selectedClass} — ${period.charAt(0).toUpperCase() + period.slice(1)} Report`} />
            )}
            <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
              <DataTable
                columns={columns}
                data={flatRows}
                searchable
                searchPlaceholder="Search by student..."
                emptyMessage="No attendance records for this period."
              />
            </div>
          </>
        )}
      </div>
    </Layout>
  );
};

export default TeacherReportsPage;
