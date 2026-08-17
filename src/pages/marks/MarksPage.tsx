// src/pages/marks/MarksPage.tsx
import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  BookOpen,
  User,
  GraduationCap,
  Filter,
  Award,
  CheckCircle,
  XCircle,
  BarChart3,
  Eye,
  FileSpreadsheet,
} from 'lucide-react';

import Layout from '../../components/common/Layout';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import StatCard from '../../components/common/StatCard';
import { useAuth } from '../../contexts/AuthContext';
import { getDoc, doc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../firebase/config';
import {
  subscribeStudentMarks,
  submitStudentMarks,
  deleteStudentMarks,
  getStudentsByClass,
} from '../../firebase/firestore';
import type { StudentMarks, Student, Teacher } from '../../types';
import clsx from 'clsx';

const schema = z.object({
  subject: z.string().min(1, 'Subject is required'),
  class: z.string().min(1, 'Class is required'),
  examName: z.string().min(3, 'Exam Name must be at least 3 characters'),
  maxMarks: z.coerce.number().min(1, 'Maximum marks must be at least 1'),
  date: z.string().min(1, 'Date is required'),
});

type FormData = z.infer<typeof schema>;

const SUBJECTS = [
  'Mathematics',
  'Science',
  'English',
  'History',
  'Geography',
  'Tamil',
  'Computer Science',
];

const CLASSES = ['9th', '10th', '11th', '12th'];

const getGrade = (percentage: number): { grade: string; color: string } => {
  if (percentage >= 90) return { grade: 'A+', color: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/30' };
  if (percentage >= 80) return { grade: 'A', color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/30' };
  if (percentage >= 70) return { grade: 'B', color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30' };
  if (percentage >= 60) return { grade: 'C', color: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30' };
  if (percentage >= 50) return { grade: 'D', color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30' };
  if (percentage >= 40) return { grade: 'E', color: 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/30' };
  return { grade: 'F', color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30' };
};

const MarksPage: React.FC = () => {
  const { user } = useAuth();
  const [marksList, setMarksList] = useState<StudentMarks[]>([]);
  const [loading, setLoading] = useState(true);
  const [_teacher, setTeacher] = useState<Teacher | null>(null);
  const [studentProfile, setStudentProfile] = useState<Student | null>(null);

  // Form modals state
  const [isOpen, setIsOpen] = useState(false);
  const [viewingRecord, setViewingRecord] = useState<StudentMarks | null>(null);
  const [viewingStudents, setViewingStudents] = useState<Student[]>([]);
  const [editMarksRecord, setEditMarksRecord] = useState<StudentMarks | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentMarks | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Students for currently selected class in form
  const [formStudents, setFormStudents] = useState<Student[]>([]);
  const [formMarks, setFormMarks] = useState<Record<string, number>>({});
  const [loadingFormStudents, setLoadingFormStudents] = useState(false);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('All');
  const [selectedClass, setSelectedClass] = useState('All');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema) as never,
    defaultValues: {
      date: new Date().toISOString().split('T')[0],
      maxMarks: 100,
    },
  });

  const canManage = user?.role === 'admin' || user?.role === 'teacher';

  const watchedClass = watch('class');
  const watchedMaxMarks = watch('maxMarks') || 100;

  // Load teacher assigned classes / student profile details
  useEffect(() => {
    if (!user) return;

    const loadProfile = async () => {
      if (user.role === 'teacher') {
        const snap = await getDoc(doc(db, 'teachers', user.uid));
        if (snap.exists()) {
          setTeacher(snap.data() as Teacher);
        }
      } else if (user.role === 'student') {
        const snap = await getDoc(doc(db, 'students', user.uid));
        if (snap.exists()) {
          setStudentProfile(snap.data() as Student);
        } else if (user.email) {
          const q = query(collection(db, 'students'), where('parentEmail', '==', user.email));
          const querySnap = await getDocs(q);
          if (!querySnap.empty) {
            setStudentProfile(querySnap.docs[0].data() as Student);
          }
        }
      }
    };

    loadProfile();

    const unsub = subscribeStudentMarks((m) => {
      setMarksList(m);
      setLoading(false);
    });

    return unsub;
  }, [user]);

  // Load students dynamically when Class is chosen in Add/Edit modal
  useEffect(() => {
    if (!watchedClass || !isOpen) return;

    const fetchStudents = async () => {
      setLoadingFormStudents(true);
      try {
        const studs = await getStudentsByClass(watchedClass, 'A');
        studs.sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
        setFormStudents(studs);

        // Prepopulate scores if adding new, or retain values if editing
        const initialMarks: Record<string, number> = {};
        studs.forEach((s) => {
          initialMarks[s.studentId] = editMarksRecord?.marksRecords[s.studentId] ?? 0;
        });
        setFormMarks(initialMarks);
      } catch (err) {
        console.error(err);
        toast.error('Failed to load students for selection');
      } finally {
        setLoadingFormStudents(false);
      }
    };

    fetchStudents();
  }, [watchedClass, isOpen, editMarksRecord]);

  const openAdd = () => {
    setEditMarksRecord(null);
    setFormStudents([]);
    setFormMarks({});
    reset({
      subject: '',
      class: '',
      examName: '',
      maxMarks: 100,
      date: new Date().toISOString().split('T')[0],
    });
    setIsOpen(true);
  };

  const openEdit = (m: StudentMarks, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditMarksRecord(m);
    reset({
      subject: m.subject,
      class: m.class,
      examName: m.examName,
      maxMarks: m.maxMarks,
      date: m.date,
    });
    setIsOpen(true);
  };

  const openDelete = (m: StudentMarks, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteTarget(m);
  };

  const openView = async (m: StudentMarks) => {
    setViewingRecord(m);
    try {
      const studs = await getStudentsByClass(m.class, 'A');
      studs.sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
      setViewingStudents(studs);
    } catch {
      toast.error('Failed to load students list for viewing');
    }
  };

  const onSubmit = async (data: FormData) => {
    if (!user) return;
    if (formStudents.length === 0) {
      toast.error('No students found in the selected class');
      return;
    }

    // Validate student marks do not exceed maxMarks
    for (const [studentId, score] of Object.entries(formMarks)) {
      if (score < 0 || score > data.maxMarks) {
        const studentName = formStudents.find((s) => s.studentId === studentId)?.name || 'Student';
        toast.error(`Marks for ${studentName} must be between 0 and ${data.maxMarks}`);
        return;
      }
    }

    setSubmitting(true);
    const payload = {
      ...data,
      section: 'A',
      marksRecords: formMarks,
      teacherId: user.uid,
      addedBy: user.name,
    };

    try {
      await submitStudentMarks(payload);
      toast.success(editMarksRecord ? 'Marks updated successfully!' : 'Marks added successfully!');
      setIsOpen(false);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save student marks');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;
    try {
      await deleteStudentMarks(deleteTarget.id);
      toast.success('Marks record deleted successfully!');
      setDeleteTarget(null);
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete marks record');
    }
  };

  const handleMarkChange = (studentId: string, value: number) => {
    setFormMarks((prev) => ({
      ...prev,
      [studentId]: value,
    }));
  };

  // Filtered marks records for Teachers / Admins
  const filteredMarks = marksList.filter((m) => {
    const matchesSearch =
      m.examName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.subject.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSubject = selectedSubject === 'All' || m.subject === selectedSubject;
    const matchesClass =
      selectedClass === 'All' || m.class === selectedClass;
    return matchesSearch && matchesSubject && matchesClass;
  });

  if (loading) {
    return (
      <Layout title="Student Marks">
        <LoadingSpinner className="mt-20" />
      </Layout>
    );
  }

  // ─── STUDENT DASHBOARD RENDER ──────────────────────────────────────────────
  if (user?.role === 'student') {
    // Filter marks records relevant to student's class
    const studentMarksList = studentProfile
      ? marksList.filter(
          (m) =>
            m.class === studentProfile.class
        )
      : [];

    const examResults = studentMarksList
      .map((m) => {
        const score = studentProfile ? (m.marksRecords[studentProfile.studentId] ?? null) : null;
        const percentage = score !== null ? Math.round((score / m.maxMarks) * 100) : 0;
        const pass = percentage >= 40;
        const { grade, color } = getGrade(percentage);
        return {
          id: m.id,
          examName: m.examName,
          subject: m.subject,
          score,
          maxMarks: m.maxMarks,
          percentage,
          grade,
          color,
          pass,
          date: m.date,
          addedBy: m.addedBy,
        };
      })
      .filter((r) => r.score !== null);

    // Stats calculations
    const totalExams = examResults.length;
    const totalPercentage = examResults.reduce((acc, r) => acc + r.percentage, 0);
    const averagePercentage = totalExams > 0 ? Math.round(totalPercentage / totalExams) : 0;
    const passedExams = examResults.filter((r) => r.pass).length;
    const failedExams = totalExams - passedExams;
    const overallGrade = getGrade(averagePercentage);

    // Subject averages
    const subjectStats: Record<string, { totalPct: number; count: number }> = {};
    examResults.forEach((r) => {
      if (!subjectStats[r.subject]) subjectStats[r.subject] = { totalPct: 0, count: 0 };
      subjectStats[r.subject].totalPct += r.percentage;
      subjectStats[r.subject].count += 1;
    });

    return (
      <Layout title="Student Marks">
        <div className="space-y-6">
          {/* Welcome Card */}
          <div className="rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 p-6 text-white shadow-lg shadow-indigo-600/20">
            <p className="text-sm font-medium text-indigo-100">Performance Report Card</p>
            <h2 className="text-2xl font-bold">{studentProfile?.name || user.name}</h2>
            {studentProfile && (
              <p className="text-xs text-indigo-200 mt-0.5">
                Roll Number: {studentProfile.rollNumber} • Class {studentProfile.class}
              </p>
            )}
          </div>

          {/* Stats Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Average Marks"
              value={`${averagePercentage}%`}
              icon={BarChart3}
              color="indigo"
              subtitle={`Overall Grade: ${overallGrade.grade}`}
            />
            <StatCard
              title="Exams Attempted"
              value={totalExams}
              icon={BookOpen}
              color="cyan"
              subtitle="All semesters"
            />
            <StatCard
              title="Passed Exams"
              value={passedExams}
              icon={CheckCircle}
              color="emerald"
              subtitle={`${passedExams} of ${totalExams} passed`}
            />
            <StatCard
              title="Failed / Re-tests"
              value={failedExams}
              icon={XCircle}
              color="rose"
              subtitle={`${failedExams} exam(s) failed`}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Subject Breakdown */}
            <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm lg:col-span-1">
              <h3 className="text-sm font-bold text-gray-950 dark:text-white mb-4 flex items-center gap-2">
                <Award size={16} className="text-violet-600" />
                Subject performance
              </h3>
              {Object.keys(subjectStats).length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-12">No exam data available.</p>
              ) : (
                <div className="space-y-4">
                  {Object.entries(subjectStats).map(([subj, stats]) => {
                    const avg = Math.round(stats.totalPct / stats.count);
                    const gradeDetail = getGrade(avg);
                    return (
                      <div key={subj} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold text-gray-700 dark:text-gray-300">
                          <span>{subj}</span>
                          <span className="flex items-center gap-1.5">
                            <span>{avg}%</span>
                            <span className={clsx('px-1.5 py-0.5 rounded text-[10px] font-bold', gradeDetail.color)}>
                              {gradeDetail.grade}
                            </span>
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                          <div
                            className={clsx(
                              'h-full rounded-full transition-all duration-500',
                              avg >= 80 ? 'bg-indigo-600' : avg >= 60 ? 'bg-emerald-500' : avg >= 40 ? 'bg-amber-500' : 'bg-rose-500'
                            )}
                            style={{ width: `${avg}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Detailed Marks List */}
            <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden lg:col-span-2">
              <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-850">
                <h3 className="text-sm font-bold text-gray-950 dark:text-white flex items-center gap-2">
                  <FileSpreadsheet size={16} className="text-indigo-600" />
                  Detailed Report Card
                </h3>
              </div>

              {examResults.length === 0 ? (
                <div className="p-12 text-center text-sm text-gray-400 dark:text-gray-500">
                  No marks have been entered for you yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/20 text-xs font-semibold text-gray-500 uppercase">
                        <th className="px-5 py-3.5">Exam Name</th>
                        <th className="px-5 py-3.5">Subject</th>
                        <th className="px-5 py-3.5 text-center">Score</th>
                        <th className="px-5 py-3.5 text-center">Percentage</th>
                        <th className="px-5 py-3.5 text-center">Grade</th>
                        <th className="px-5 py-3.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {examResults.map((r) => (
                        <tr key={r.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-750/30 transition-colors">
                          <td className="px-5 py-4 font-semibold text-gray-900 dark:text-white">{r.examName}</td>
                          <td className="px-5 py-4 text-gray-600 dark:text-gray-400">{r.subject}</td>
                          <td className="px-5 py-4 text-center font-mono font-medium text-gray-900 dark:text-white">
                            {r.score} <span className="text-xs text-gray-400">/ {r.maxMarks}</span>
                          </td>
                          <td className="px-5 py-4 text-center font-semibold text-gray-900 dark:text-white">
                            {r.percentage}%
                          </td>
                          <td className="px-5 py-4 text-center">
                            <span className={clsx('px-2 py-0.5 rounded-lg text-xs font-bold', r.color)}>
                              {r.grade}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-center">
                            <span
                              className={clsx(
                                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                                r.pass
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400'
                                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950/30 dark:text-rose-400'
                              )}
                            >
                              {r.pass ? 'Pass' : 'Fail'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  // ─── TEACHER & ADMIN DASHBOARD RENDER ──────────────────────────────────────

  return (
    <Layout title="Student Marks">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Student Examination Marks</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Submit, update, and manage academic exam marks for students.
            </p>
          </div>
          {canManage && (
            <button
              onClick={openAdd}
              className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors shadow shadow-indigo-600/10 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <Plus size={16} /> Enter Marks
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-4 shadow-sm">
          {/* Search */}
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search exams or subjects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 pl-10 pr-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
            />
          </div>

          {/* Subject Filter */}
          <div className="relative">
            <Filter size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 pl-10 pr-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white appearance-none cursor-pointer"
            >
              <option value="All">All Subjects</option>
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Class Filter */}
          <div className="relative">
            <GraduationCap size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 pl-10 pr-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white appearance-none cursor-pointer"
            >
              <option value="All">All Classes</option>
              {CLASSES.map((c) => (
                <option key={c} value={c}>
                  Class {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Marks Records List */}
        {filteredMarks.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-12 text-center shadow-sm">
            <div className="rounded-full bg-indigo-50 dark:bg-indigo-950/40 p-4 text-indigo-500 mb-4">
              <Award size={32} />
            </div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">No exam records found</h3>
            <p className="text-sm text-gray-400 max-w-xs mt-1">
              Try modifying your search query or dropdown filters, or click 'Enter Marks' to log new grades.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredMarks.map((record) => (
              <div
                key={record.id}
                onClick={() => openView(record)}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md cursor-pointer p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 px-2.5 py-1 text-xs font-semibold">
                      Class {record.class}
                    </span>
                    <span className="text-[11px] text-gray-400 font-medium">
                      {record.date}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-gray-900 dark:text-white group-hover:text-indigo-600 transition-colors line-clamp-1">
                    {record.examName}
                  </h3>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mt-1">
                    {record.subject}
                  </p>

                  <div className="mt-4 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                    <div className="flex items-center gap-1">
                      <GraduationCap size={13} />
                      <span>{Object.keys(record.marksRecords).length} Students</span>
                    </div>
                    <div className="flex items-center gap-1 font-mono font-medium">
                      <span>Max: {record.maxMarks}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between text-[10px] text-gray-400">
                  <div className="flex items-center gap-1 truncate max-w-[130px]">
                    <User size={10} />
                    <span>By: {record.addedBy}</span>
                  </div>
                  <button className="flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-500">
                    <Eye size={12} /> View list
                  </button>
                </div>

                {/* Edit & Delete Controls */}
                {canManage && (
                  <div className="absolute right-3 top-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                    <button
                      onClick={(e) => openEdit(record, e)}
                      className="rounded-lg bg-white/95 dark:bg-gray-800/95 border border-gray-200 dark:border-gray-600 p-1.5 text-indigo-600 hover:text-indigo-500 shadow transition-colors"
                      title="Edit Marks"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      onClick={(e) => openDelete(record, e)}
                      className="rounded-lg bg-white/95 dark:bg-gray-800/95 border border-gray-200 dark:border-gray-600 p-1.5 text-rose-600 hover:text-rose-500 shadow transition-colors"
                      title="Delete Record"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Marks Viewer Modal */}
      {viewingRecord && (
        <Modal
          isOpen={!!viewingRecord}
          onClose={() => {
            setViewingRecord(null);
            setViewingStudents([]);
          }}
          title={`${viewingRecord.examName} Marks: Class ${viewingRecord.class}`}
          size="lg"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-gray-50 dark:bg-gray-850 p-3.5 rounded-xl border border-gray-100 dark:border-gray-700/60 text-xs">
              <div>
                <span className="block text-gray-400">Subject</span>
                <span className="font-semibold text-gray-800 dark:text-gray-200">{viewingRecord.subject}</span>
              </div>
              <div>
                <span className="block text-gray-400">Max Marks</span>
                <span className="font-semibold text-gray-800 dark:text-gray-200">{viewingRecord.maxMarks}</span>
              </div>
              <div>
                <span className="block text-gray-400">Date</span>
                <span className="font-semibold text-gray-800 dark:text-gray-200">{viewingRecord.date}</span>
              </div>
              <div>
                <span className="block text-gray-400">Submitted By</span>
                <span className="font-semibold text-gray-800 dark:text-gray-200">{viewingRecord.addedBy}</span>
              </div>
            </div>

            {viewingStudents.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-400 dark:text-gray-500">
                No students enrolled in this class.
              </div>
            ) : (
              <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden max-h-96 overflow-y-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-750 bg-gray-100 dark:bg-gray-800 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      <th className="px-4 py-2.5">Roll No</th>
                      <th className="px-4 py-2.5">Student Name</th>
                      <th className="px-4 py-2.5 text-center">Score</th>
                      <th className="px-4 py-2.5 text-center">Grade</th>
                      <th className="px-4 py-2.5 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {viewingStudents.map((stud) => {
                      const score = viewingRecord.marksRecords[stud.studentId] ?? 0;
                      const percentage = Math.round((score / viewingRecord.maxMarks) * 100);
                      const { grade, color } = getGrade(percentage);
                      const pass = percentage >= 40;
                      return (
                        <tr key={stud.studentId} className="hover:bg-gray-50/50 dark:hover:bg-gray-750/30 transition-colors">
                          <td className="px-4 py-2 text-gray-500 font-mono font-medium text-xs">{stud.rollNumber}</td>
                          <td className="px-4 py-2 font-semibold text-gray-900 dark:text-white">{stud.name}</td>
                          <td className="px-4 py-2 text-center font-mono font-semibold">
                            {score} <span className="text-xs text-gray-400">/ {viewingRecord.maxMarks}</span>
                          </td>
                          <td className="px-4 py-2 text-center">
                            <span className={clsx('px-1.5 py-0.5 rounded text-xs font-bold', color)}>
                              {grade}
                            </span>
                          </td>
                          <td className="px-4 py-2 text-center">
                            <span
                              className={clsx(
                                'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                                pass
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400'
                                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400'
                              )}
                            >
                              {pass ? 'Pass' : 'Fail'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Add / Edit Marks Modal */}
      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={editMarksRecord ? 'Edit Student Marks' : 'Enter Student Marks'}
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Subject
              </label>
              <select
                {...register('subject')}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white appearance-none cursor-pointer"
              >
                <option value="">Select Subject</option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {errors.subject && <p className="mt-0.5 text-xs text-rose-500">{errors.subject.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Exam Name
              </label>
              <input
                {...register('examName')}
                placeholder="e.g. Unit Test 1, Midterm"
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
              />
              {errors.examName && <p className="mt-0.5 text-xs text-rose-500">{errors.examName.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Class
              </label>
              <select
                {...register('class')}
                disabled={!!editMarksRecord}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white appearance-none cursor-pointer disabled:opacity-60"
              >
                <option value="">Select</option>
                {CLASSES.map((c) => (
                  <option key={c} value={c}>
                    Class {c}
                  </option>
                ))}
              </select>
              {errors.class && <p className="mt-0.5 text-xs text-rose-500">{errors.class.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Max Marks
              </label>
              <input
                type="number"
                {...register('maxMarks')}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
              />
              {errors.maxMarks && <p className="mt-0.5 text-xs text-rose-500">{errors.maxMarks.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Exam Date
              </label>
              <input
                type="date"
                {...register('date')}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
              />
              {errors.date && <p className="mt-0.5 text-xs text-rose-500">{errors.date.message}</p>}
            </div>
          </div>

          {/* Student Marks Inputs */}
          <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
            <h4 className="text-xs font-bold text-gray-900 dark:text-white mb-2 uppercase tracking-wide">
              Student Marks Roster
            </h4>

            {loadingFormStudents ? (
              <div className="py-8 flex justify-center"><LoadingSpinner size="sm" /></div>
            ) : watchedClass && formStudents.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-6">
                No students found in Class {watchedClass}.
              </p>
            ) : !watchedClass ? (
              <p className="text-xs text-gray-400 text-center py-6">
                Select a class to load students.
              </p>
            ) : (
              <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden max-h-60 overflow-y-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-750 bg-gray-50 dark:bg-gray-800/40 text-[10px] font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      <th className="px-4 py-2">Roll No</th>
                      <th className="px-4 py-2">Student Name</th>
                      <th className="px-4 py-2 text-right">Marks (Max: {watchedMaxMarks})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {formStudents.map((s) => (
                      <tr key={s.studentId} className="hover:bg-gray-50/50 dark:hover:bg-gray-750/10">
                        <td className="px-4 py-2 text-gray-500 font-mono text-xs">{s.rollNumber}</td>
                        <td className="px-4 py-2 font-medium text-gray-900 dark:text-white">{s.name}</td>
                        <td className="px-4 py-2 text-right">
                          <input
                            type="number"
                            min="0"
                            max={watchedMaxMarks}
                            value={formMarks[s.studentId] ?? 0}
                            onChange={(e) => handleMarkChange(s.studentId, Number(e.target.value))}
                            className="w-20 rounded-lg border border-gray-200 dark:border-gray-750 bg-white dark:bg-gray-900 px-2.5 py-1 text-sm text-right outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white font-mono"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex gap-3 pt-3 border-t border-gray-100 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="flex-1 rounded-xl border border-gray-200 dark:border-gray-700 py-2.5 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors focus:outline-none"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors shadow shadow-indigo-600/10 focus:outline-none disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editMarksRecord ? 'Update Marks' : 'Submit Marks'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Marks Confirmation Modal */}
      <Modal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete Exam Record"
        size="sm"
      >
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-900/30">
            <Trash2 size={22} className="text-rose-600" />
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Are you sure you want to delete the exam marks for <strong>{deleteTarget?.examName} - {deleteTarget?.subject}</strong>?
            This will remove marks for all students in Class {deleteTarget?.class} permanently.
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => setDeleteTarget(null)}
              className="flex-1 rounded-xl border border-gray-200 dark:border-gray-700 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleDelete}
              className="flex-1 rounded-xl bg-rose-600 py-2 text-sm font-medium text-white hover:bg-rose-500 transition-colors"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
};

export default MarksPage;
