// src/pages/admin/TeacherAttendancePage.tsx
import React, { useEffect, useState } from 'react';
import { CalendarCheck, Download, FileSpreadsheet } from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/common/Layout';
import DataTable from '../../components/common/DataTable';
import type { Column } from '../../components/common/DataTable';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { subscribeTeachers, markTeacherAttendance, getTeacherAttendance } from '../../firebase/firestore';
import { today, formatDate } from '../../utils/dateUtils';
import { exportToPDF, exportToExcel } from '../../utils/exportUtils';
import type { Teacher, TeacherAttendance, AttendanceStatus } from '../../types';
import clsx from 'clsx';

const STATUS_OPTIONS: AttendanceStatus[] = ['Present', 'Absent', 'Late', 'Leave'];

const statusStyles: Record<AttendanceStatus, string> = {
  Present: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800',
  Absent: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400 border-rose-200 dark:border-rose-800',
  Late: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800',
  Leave: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800',
};

const TeacherAttendancePage: React.FC = () => {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [attendance, setAttendance] = useState<Map<string, AttendanceStatus>>(new Map());
  const [history, setHistory] = useState<TeacherAttendance[]>([]);
  const [selectedDate, setSelectedDate] = useState(today());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'mark' | 'history'>('mark');
  const [filterDate, setFilterDate] = useState({ start: '', end: '' });

  useEffect(() => {
    const unsub = subscribeTeachers((t) => { setTeachers(t); setLoading(false); });
    return unsub;
  }, []);

  useEffect(() => {
    if (tab === 'history') loadHistory();
  }, [tab, filterDate]);

  const loadHistory = async () => {
    const records = await getTeacherAttendance(undefined, filterDate.start, filterDate.end);
    setHistory(records);
  };

  const handleStatusChange = (teacherId: string, status: AttendanceStatus) => {
    setAttendance(prev => new Map(prev).set(teacherId, status));
  };

  const markAll = (status: AttendanceStatus) => {
    const map = new Map<string, AttendanceStatus>();
    teachers.forEach(t => map.set(t.teacherId, status));
    setAttendance(map);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await Promise.all(
        teachers.map(t => {
          const status = attendance.get(t.teacherId);
          if (status) {
            return markTeacherAttendance({ teacherId: t.teacherId, date: selectedDate, status, markedBy: 'admin' });
          }
          return Promise.resolve();
        })
      );
      toast.success(`Attendance saved for ${selectedDate}`);
    } catch { toast.error('Failed to save attendance'); }
    finally { setSaving(false); }
  };

  const handleExportPDF = () => {
    exportToPDF(
      `Teacher Attendance - ${selectedDate}`,
      ['Teacher', 'Subject', 'Status'],
      teachers.map(t => [t.name, t.subject, attendance.get(t.teacherId) || 'Not Marked'])
    );
  };

  const handleExportExcel = () => {
    exportToExcel(
      `Teacher Attendance - ${selectedDate}`,
      ['Teacher', 'Subject', 'Status'],
      teachers.map(t => [t.name, t.subject, attendance.get(t.teacherId) || 'Not Marked'])
    );
  };

  const historyColumns: Column<Record<string, unknown>>[] = [
    { key: 'date', label: 'Date', sortable: true, render: r => formatDate(String(r.date)) },
    {
      key: 'teacherId', label: 'Teacher',
      render: r => teachers.find(t => t.teacherId === String(r.teacherId))?.name || String(r.teacherId),
    },
    {
      key: 'status', label: 'Status',
      render: r => (
        <span className={clsx('rounded-full px-2.5 py-0.5 text-xs font-medium border', statusStyles[r.status as AttendanceStatus])}>
          {String(r.status)}
        </span>
      ),
    },
  ];

  if (loading) return <Layout title="Teacher Attendance"><LoadingSpinner className="mt-20" /></Layout>;

  return (
    <Layout title="Teacher Attendance">
      <div className="space-y-5">
        {/* Tabs */}
        <div className="flex gap-1 rounded-xl bg-gray-100 dark:bg-gray-800 p-1 w-fit">
          {(['mark', 'history'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={clsx(
                'rounded-lg px-4 py-1.5 text-sm font-medium transition-colors capitalize',
                tab === t ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
              )}
            >
              {t === 'mark' ? 'Mark Attendance' : 'History'}
            </button>
          ))}
        </div>

        {tab === 'mark' ? (
          <div className="space-y-4">
            {/* Controls */}
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Date</label>
                <input
                  type="date"
                  value={selectedDate}
                  max={today()}
                  onChange={e => setSelectedDate(e.target.value)}
                  className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex gap-2 mt-4">
                {STATUS_OPTIONS.map(s => (
                  <button key={s} onClick={() => markAll(s)}
                    className={clsx('rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors', statusStyles[s])}>
                    All {s}
                  </button>
                ))}
              </div>
              <div className="ml-auto flex gap-2 mt-4">
                <button onClick={handleExportPDF} className="flex items-center gap-2 rounded-xl border border-gray-200 dark:border-gray-700 px-3 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">
                  <Download size={14} /> PDF
                </button>
                <button onClick={handleExportExcel} className="flex items-center gap-2 rounded-xl border border-gray-200 dark:border-gray-700 px-3 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">
                  <FileSpreadsheet size={14} /> Excel
                </button>
              </div>
            </div>

            {/* Teacher list */}
            <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2">
                  <CalendarCheck size={16} className="text-indigo-500" />
                  Attendance for {formatDate(selectedDate)}
                </h3>
                <span className="text-xs text-gray-400">{attendance.size}/{teachers.length} marked</span>
              </div>
              <div className="divide-y divide-gray-100 dark:divide-gray-700">
                {teachers.map(teacher => (
                  <div key={teacher.teacherId} className="flex items-center gap-4 px-4 py-3">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900 dark:text-white">{teacher.name}</p>
                      <p className="text-xs text-gray-400">{teacher.subject}</p>
                    </div>
                    <div className="flex gap-1.5">
                      {STATUS_OPTIONS.map(s => (
                        <button
                          key={s}
                          onClick={() => handleStatusChange(teacher.teacherId, s)}
                          className={clsx(
                            'rounded-lg px-2.5 py-1 text-xs font-medium border transition-all',
                            attendance.get(teacher.teacherId) === s
                              ? statusStyles[s] + ' ring-2 ring-offset-1 ring-current'
                              : 'border-gray-200 dark:border-gray-700 text-gray-400 hover:border-gray-400'
                          )}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                {teachers.length === 0 && (
                  <p className="px-4 py-8 text-center text-sm text-gray-400">No teachers registered</p>
                )}
              </div>
              <div className="p-4 border-t border-gray-100 dark:border-gray-700">
                <button
                  onClick={handleSave}
                  disabled={saving || attendance.size === 0}
                  className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Attendance'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex gap-3 flex-wrap">
              <div>
                <label className="block text-xs text-gray-500 mb-1">From</label>
                <input type="date" value={filterDate.start} onChange={e => setFilterDate(p => ({ ...p, start: e.target.value }))}
                  className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">To</label>
                <input type="date" value={filterDate.end} onChange={e => setFilterDate(p => ({ ...p, end: e.target.value }))}
                  className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="mt-4">
                <button onClick={loadHistory} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 transition-colors">
                  Filter
                </button>
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
              <DataTable
                columns={historyColumns}
                data={history as unknown as Record<string, unknown>[]}
                searchable
                searchPlaceholder="Search history..."
                emptyMessage="No history found for selected range."
              />
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default TeacherAttendancePage;
