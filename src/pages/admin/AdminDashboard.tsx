// src/pages/admin/AdminDashboard.tsx
import React, { useEffect, useState } from 'react';
import { Users, GraduationCap, UserCheck, BookOpen, TrendingUp, Calendar, ShieldAlert } from 'lucide-react';
import Layout from '../../components/common/Layout';
import StatCard from '../../components/common/StatCard';
import { AttendanceBarChart, AttendancePieChart } from '../../components/common/AttendanceChart';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { subscribeTeachers, subscribeStudents, subscribeTeacherAttendanceToday, subscribeStudentAttendanceToday, getStudentAttendance } from '../../firebase/firestore';
import { today, formatDate, getLast7Days } from '../../utils/dateUtils';
import type { Teacher, Student, TeacherAttendance, StudentAttendance, ChartData } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

const AdminDashboard: React.FC = () => {
  const { maintenanceMode, setMaintenanceModeInDB } = useAuth();
  const [isToggling, setIsToggling] = useState(false);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [teacherAttToday, setTeacherAttToday] = useState<TeacherAttendance[]>([]);
  const [studentAttToday, setStudentAttToday] = useState<StudentAttendance[]>([]);
  const [weeklyRecords, setWeeklyRecords] = useState<StudentAttendance[]>([]);
  const [loading, setLoading] = useState(true);

  const handleToggleMaintenance = async () => {
    setIsToggling(true);
    try {
      await setMaintenanceModeInDB(!maintenanceMode);
      toast.success(
        !maintenanceMode
          ? 'Maintenance mode activated. All non-admin sessions are now blocked.'
          : 'Maintenance mode deactivated. Portal is now open to everyone.'
      );
    } catch (err) {
      toast.error('Failed to update system status.');
    } finally {
      setIsToggling(false);
    }
  };

  useEffect(() => {
    const unsub1 = subscribeTeachers(setTeachers);
    const unsub2 = subscribeStudents(setStudents);
    const unsub3 = subscribeTeacherAttendanceToday(today(), setTeacherAttToday);
    const unsub4 = subscribeStudentAttendanceToday(today(), setStudentAttToday);
    
    // Fetch weekly student attendance for the trend chart
    const last7 = getLast7Days();
    getStudentAttendance(undefined, undefined, last7[0], last7[6])
      .then((data) => {
        setWeeklyRecords(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to fetch weekly attendance:', err);
        setLoading(false);
      });

    return () => { unsub1(); unsub2(); unsub3(); unsub4(); };
  }, []);

  const presentTeachers = teacherAttToday.filter(a => a.status === 'Present').length;

  const presentStudentsToday = studentAttToday.reduce((acc, record) => {
    return acc + Object.values(record.attendanceRecords).filter(s => s === 'Present').length;
  }, 0);

  const totalStudentsMarked = studentAttToday.reduce((acc, record) => {
    return acc + Object.keys(record.attendanceRecords).length;
  }, 0);

  // Chart data - last 7 days fetched from database
  const chartData: ChartData[] = getLast7Days().map((date) => {
    const dayRecords = weeklyRecords.filter(r => r.date === date);
    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;

    dayRecords.forEach(r => {
      Object.values(r.attendanceRecords).forEach(status => {
        if (status === 'Present') present++;
        else if (status === 'Absent') absent++;
        else if (status === 'Late') late++;
        else if (status === 'Leave') leave++;
      });
    });

    return {
      name: formatDate(date).split(' ')[0],
      present,
      absent,
      late,
      leave,
    };
  });

  const pieData = {
    present: presentStudentsToday,
    absent: totalStudentsMarked - presentStudentsToday,
    late: 0,
    leave: 0,
  };

  if (loading) return <Layout title="Dashboard"><LoadingSpinner className="mt-20" /></Layout>;

  return (
    <Layout title="Admin Dashboard">
      <div className="space-y-6">
        {/* Date banner */}
        <div className="flex items-center justify-between flex-wrap gap-2 text-sm text-gray-500 dark:text-gray-400">
          <div className="flex items-center gap-2">
            <Calendar size={15} />
            <span>{formatDate(today())}</span>
            <span className="ml-2 rounded-full bg-emerald-100 dark:bg-emerald-900/30 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Live
            </span>
          </div>
        </div>

        {/* Maintenance Toggle Widget */}
        <div className={`rounded-2xl border p-5 shadow-sm transition-all duration-300 ${
          maintenanceMode
            ? 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200'
            : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className={`p-2 rounded-xl mt-0.5 ${
                maintenanceMode
                  ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                  : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400'
              }`}>
                <ShieldAlert size={20} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-950 dark:text-white">
                  System Maintenance Mode
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {maintenanceMode
                    ? 'Currently blocking all student and staff access. Only administrators can view dashboards.'
                    : 'System is open. Students and staff can access their accounts normally.'}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <span className={`text-xs font-semibold ${
                maintenanceMode ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}>
                {maintenanceMode ? 'MAINTENANCE ACTIVE' : 'SYSTEM ONLINE'}
              </span>
              
              <button
                onClick={handleToggleMaintenance}
                disabled={isToggling}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  maintenanceMode ? 'bg-amber-500' : 'bg-gray-200 dark:bg-gray-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    maintenanceMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Teachers"
            value={teachers.length}
            icon={UserCheck}
            color="indigo"
            subtitle="Registered staff"
          />
          <StatCard
            title="Total Students"
            value={students.length}
            icon={GraduationCap}
            color="emerald"
            subtitle="Enrolled students"
          />
          <StatCard
            title="Present Today"
            value={presentTeachers}
            icon={Users}
            color="violet"
            subtitle={`of ${teachers.length} teachers`}
          />
          <StatCard
            title="Students Present"
            value={presentStudentsToday}
            icon={BookOpen}
            color="amber"
            subtitle={`of ${totalStudentsMarked} marked`}
          />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <AttendanceBarChart data={chartData} title="Weekly Student Attendance Trend" />
          </div>
          <div>
            <AttendancePieChart {...pieData} title="Today's Student Attendance" />
          </div>
        </div>

        {/* Quick overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Recent teacher attendance */}
          <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
              <TrendingUp size={16} className="text-indigo-500" />
              Teacher Attendance Today
            </h3>
            {teacherAttToday.length === 0 ? (
              <p className="text-sm text-gray-400">No attendance marked yet</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {teacherAttToday.slice(0, 8).map((att) => {
                  const teacher = teachers.find(t => t.teacherId === att.teacherId);
                  const statusColors: Record<string, string> = {
                    Present: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
                    Absent: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
                    Late: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
                    Leave: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
                  };
                  return (
                    <div key={att.id} className="flex items-center justify-between text-sm">
                      <span className="text-gray-700 dark:text-gray-300">{teacher?.name || att.teacherId}</span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[att.status]}`}>
                        {att.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Class-wise summary */}
          <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
              <BookOpen size={16} className="text-emerald-500" />
              Classes Submitted Today
            </h3>
            {studentAttToday.length === 0 ? (
              <p className="text-sm text-gray-400">No attendance submitted yet</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {studentAttToday.map((att) => {
                  const total = Object.keys(att.attendanceRecords).length;
                  const present = Object.values(att.attendanceRecords).filter(s => s === 'Present').length;
                  const pct = total > 0 ? Math.round((present / total) * 100) : 0;
                  return (
                    <div key={att.id} className="flex items-center justify-between text-sm">
                      <span className="text-gray-700 dark:text-gray-300">Class {att.class}-{att.section}</span>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-500">{pct}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default AdminDashboard;
