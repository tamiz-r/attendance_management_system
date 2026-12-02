// src/pages/admin/StudentAttendanceMonitor.tsx
import React, { useEffect, useState } from 'react';
import { Search, Download, FileSpreadsheet } from 'lucide-react';
import Layout from '../../components/common/Layout';
import DataTable from '../../components/common/DataTable';
import type { Column } from '../../components/common/DataTable';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { getStudentAttendance, subscribeStudents } from '../../firebase/firestore';
import { today, formatDate, getLast30Days } from '../../utils/dateUtils';
import { exportToPDF, exportToExcel } from '../../utils/exportUtils';
import type { StudentAttendance, AttendanceStatus, Student } from '../../types';
import clsx from 'clsx';

const statusColors: Record<AttendanceStatus, string> = {
  Present: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  Absent: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
  Late: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  Leave: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
};

const CLASSES = ['9th','10th','11th','12th'];

const StudentAttendanceMonitor: React.FC = () => {
  const [records, setRecords] = useState<StudentAttendance[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ class: '', startDate: getLast30Days().start, endDate: today() });
  const [studentSearch, setStudentSearch] = useState('');

  useEffect(() => { handleSearch(); }, []);

  useEffect(() => {
    const unsub = subscribeStudents(setStudents);
    return () => unsub();
  }, []);

  const studentMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    students.forEach(s => {
      map[s.studentId] = s.name;
    });
    return map;
  }, [students]);

  const handleSearch = async () => {
    setLoading(true);
    try {
      const data = await getStudentAttendance(
        filters.class || undefined,
        undefined,
        filters.startDate,
        filters.endDate
      );
      setRecords(data);
    } catch { }
    finally { setLoading(false); }
  };

  // Flatten records for table display
  const flatRows = records.flatMap(r =>
    Object.entries(r.attendanceRecords)
      .map(([studentId, status]) => {
        const studentName = studentMap[studentId] || studentId;
        return {
          date: r.date,
          class: r.class,
          section: r.section,
          studentId,
          studentName,
          status,
          teacherId: r.teacherId,
        };
      })
      .filter(row =>
        studentSearch === '' ||
        row.studentName.toLowerCase().includes(studentSearch.toLowerCase()) ||
        row.studentId.toLowerCase().includes(studentSearch.toLowerCase())
      )
  );

  const handleExportPDF = () => {
    exportToPDF(
      `Student Attendance ${filters.startDate} to ${filters.endDate}`,
      ['Date', 'Class', 'Student Name', 'Status'],
      flatRows.map(r => [r.date, r.class, r.studentName, r.status])
    );
  };

  const handleExportExcel = () => {
    exportToExcel(
      `Student Attendance ${filters.startDate} to ${filters.endDate}`,
      ['Date', 'Class', 'Student Name', 'Status'],
      flatRows.map(r => [r.date, r.class, r.studentName, r.status])
    );
  };

  const columns: Column<Record<string, unknown>>[] = [
    { key: 'date', label: 'Date', sortable: true, render: r => formatDate(String(r.date)) },
    { key: 'class', label: 'Class', sortable: true, render: r => `${r.class}` },
    { key: 'studentName', label: 'Student Name', sortable: true },
    {
      key: 'status', label: 'Status',
      render: r => (
        <span className={clsx('rounded-full px-2.5 py-0.5 text-xs font-medium', statusColors[r.status as AttendanceStatus])}>
          {String(r.status)}
        </span>
      ),
    },
  ];

  // Summary stats
  const totalPresent = flatRows.filter(r => r.status === 'Present').length;
  const totalAbsent = flatRows.filter(r => r.status === 'Absent').length;
  const totalLate = flatRows.filter(r => r.status === 'Late').length;

  return (
    <Layout title="Student Attendance Monitor">
      <div className="space-y-5">
        {/* Filters */}
        <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
          <div className="flex flex-wrap gap-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Class</label>
              <select
                value={filters.class}
                onChange={e => setFilters(p => ({ ...p, class: e.target.value }))}
                className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">All Classes</option>
                {CLASSES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">From</label>
              <input type="date" value={filters.startDate} onChange={e => setFilters(p => ({ ...p, startDate: e.target.value }))}
                className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">To</label>
              <input type="date" value={filters.endDate} onChange={e => setFilters(p => ({ ...p, endDate: e.target.value }))}
                className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <div className="flex items-end gap-2">
              <button onClick={handleSearch} className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 transition-colors">
                <Search size={14} /> Search
              </button>
              <button onClick={handleExportPDF} className="flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-700 px-3 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-900">
                <Download size={14} /> PDF
              </button>
              <button onClick={handleExportExcel} className="flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-700 px-3 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-900">
                <FileSpreadsheet size={14} /> Excel
              </button>
            </div>
          </div>
        </div>

        {/* Summary pills */}
        {flatRows.length > 0 && (
          <div className="flex flex-wrap gap-3">
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-900/20 px-4 py-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
              ✓ Present: {totalPresent}
            </div>
            <div className="rounded-xl bg-rose-50 dark:bg-rose-900/20 px-4 py-2 text-sm font-medium text-rose-700 dark:text-rose-400">
              ✗ Absent: {totalAbsent}
            </div>
            <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 px-4 py-2 text-sm font-medium text-amber-700 dark:text-amber-400">
              ⏰ Late: {totalLate}
            </div>
          </div>
        )}

        {/* Search by student */}
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={studentSearch}
            onChange={e => setStudentSearch(e.target.value)}
            placeholder="Search by student name or ID..."
            className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 py-2.5 pl-9 pr-4 text-sm text-gray-700 dark:text-gray-300 outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Table */}
        <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
          {loading ? (
            <LoadingSpinner className="py-10" />
          ) : (
            <DataTable
              columns={columns}
              data={flatRows as unknown as Record<string, unknown>[]}
              emptyMessage="No records found. Use filters above to search."
            />
          )}
        </div>
      </div>
    </Layout>
  );
};

export default StudentAttendanceMonitor;
