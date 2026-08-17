// src/pages/admin/StudentManagement.tsx
import React, { useEffect, useState, useRef } from 'react';
import { Plus, Pencil, Trash2, Upload, Download } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import Layout from '../../components/common/Layout';
import DataTable from '../../components/common/DataTable';
import type { Column } from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { subscribeStudents, updateStudent, deleteStudent, addStudentsBatch } from '../../firebase/firestore';
import { parseCSV, exportToCSV } from '../../utils/exportUtils';
import type { Student } from '../../types';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { createUser } from '../../firebase/auth';

const schema = z.object({
  name: z.string().min(2, 'Name required'),
  rollNumber: z.string().min(1, 'Roll number required'),
  class: z.string().min(1, 'Class required'),
  parentEmail: z.string().email('Valid email required'),
  password: z.string().optional().or(z.literal('')),
});
type FormData = z.infer<typeof schema>;

const CLASSES = ['9th', '10th', '11th', '12th'];

const StudentManagement: React.FC = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExportCSV = () => {
    const headers = ['Name', 'Roll Number', 'Class', 'Parent Email'];
    const rows = students.map(s => [
      s.name,
      s.rollNumber,
      s.class,
      s.parentEmail || '',
    ]);
    exportToCSV('Students', headers, rows);
  };

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    const unsub = subscribeStudents((s) => { setStudents(s); setLoading(false); });
    return unsub;
  }, []);

  const openAdd = () => { setEditStudent(null); reset({ name: '', rollNumber: '', class: '', parentEmail: '', password: '' }); setIsOpen(true); };
  const openEdit = (s: Student) => {
    setEditStudent(s);
    reset({ name: s.name, rollNumber: s.rollNumber, class: s.class, parentEmail: s.parentEmail || '', password: '' });
    setIsOpen(true);
  };

  const onSubmit = async (data: FormData) => {
    setSubmitting(true);
    try {
      const studentData = {
        name: data.name,
        rollNumber: data.rollNumber,
        class: data.class,
        parentEmail: data.parentEmail || '',
        section: 'A',
      };
      if (editStudent) {
        if (data.parentEmail && !editStudent.parentEmail) {
          if (!data.password || data.password.length < 6) {
            toast.error('Password (min 6 characters) is required to create a login account.');
            setSubmitting(false);
            return;
          }
          // Create the Auth account for this old student
          await createUser(data.parentEmail, data.password, data.name, 'student');
        }
        await updateStudent(editStudent.studentId, studentData);
        toast.success('Student updated!');
      } else {
        if (!data.password || data.password.length < 6) {
          toast.error('Password must be at least 6 characters.');
          setSubmitting(false);
          return;
        }
        
        // 1. Create the user Auth account
        const credential = await createUser(data.parentEmail, data.password, data.name, 'student');
        
        // 2. Write student details using the new UID to students collection
        await setDoc(doc(db, 'students', credential.user.uid), {
          studentId: credential.user.uid,
          ...studentData,
        });

        toast.success('Student added!');
      }
      setIsOpen(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Operation failed');
    } finally { setSubmitting(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteStudent(deleteTarget.studentId);
      toast.success('Student deleted');
      setDeleteTarget(null);
    } catch { toast.error('Delete failed'); }
  };

  const handleCSVImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const rows = parseCSV(text);
      const students: Omit<Student, 'studentId'>[] = rows.map(r => ({
        name: r.name || r.Name || '',
        rollNumber: r.rollNumber || r.roll_number || r.Roll || '',
        class: r.class || r.Class || '',
        section: 'A',
        parentEmail: r.parentEmail || r.parent_email || '',
      })).filter(s => s.name && s.rollNumber);

      await addStudentsBatch(students);
      toast.success(`${students.length} students imported!`);
    } catch { toast.error('CSV import failed'); }
    finally { setImporting(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  const columns: Column<Record<string, unknown>>[] = [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'rollNumber', label: 'Roll No', sortable: true },
    {
      key: 'class', label: 'Class', sortable: true,
      render: (r) => <span className="font-medium">{String(r.class)}</span>,
    },
    { key: 'parentEmail', label: 'Parent Email' },
    {
      key: 'actions', label: 'Actions',
      render: (row) => {
        const s = row as unknown as Student;
        return (
          <div className="flex gap-1">
            <button onClick={() => openEdit(s)} className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors">
              <Pencil size={14} />
            </button>
            <button onClick={() => setDeleteTarget(s)} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors">
              <Trash2 size={14} />
            </button>
          </div>
        );
      },
    },
  ];

  if (loading) return <Layout title="Students"><LoadingSpinner className="mt-20" /></Layout>;

  return (
    <Layout title="Student Management">
      <div className="space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Students</h2>
            <p className="text-sm text-gray-500">{students.length} enrolled</p>
          </div>
          <div className="flex gap-2">
            <input ref={fileRef} type="file" accept=".csv" onChange={handleCSVImport} className="hidden" id="csv-import" />
            <label
              htmlFor="csv-import"
              className="flex items-center gap-2 cursor-pointer rounded-xl border border-gray-200 dark:border-gray-700 px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              <Upload size={15} />
              {importing ? 'Importing...' : 'Import CSV'}
            </label>
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-2 rounded-xl border border-gray-200 dark:border-gray-700 px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              <Download size={15} />
              Export CSV
            </button>
            <button onClick={openAdd} className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 transition-colors shadow">
              <Plus size={16} /> Add Student
            </button>
          </div>
        </div>

        {/* CSV template hint */}
        <div className="rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 px-4 py-3 text-xs text-blue-700 dark:text-blue-300">
          <strong>CSV Format:</strong> name, rollNumber, class, parentEmail (optional)
        </div>

        <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
          <DataTable
            columns={columns}
            data={students as unknown as Record<string, unknown>[]}
            searchable
            searchPlaceholder="Search students..."
            searchKeys={['name', 'rollNumber', 'class'] as never[]}
            emptyMessage="No students enrolled yet."
          />
        </div>
      </div>

      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title={editStudent ? 'Edit Student' : 'Add Student'} size="md">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Full Name</label>
            <input {...register('name')} className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white" placeholder="Student name" />
            {errors.name && <p className="mt-1 text-xs text-rose-500">{errors.name.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Roll Number</label>
            <input {...register('rollNumber')} className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white" placeholder="e.g. 2024001" />
            {errors.rollNumber && <p className="mt-1 text-xs text-rose-500">{errors.rollNumber.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Class</label>
            <select {...register('class')} className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white">
              <option value="">Select Class</option>
              {CLASSES.map(c => <option key={c}>{c}</option>)}
            </select>
            {errors.class && <p className="mt-1 text-xs text-rose-500">{errors.class.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Student / Parent Email</label>
            <input
              {...register('parentEmail')}
              type="email"
              disabled={!!editStudent && !!editStudent.parentEmail}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white disabled:opacity-60"
              placeholder="student@email.com"
            />
            {errors.parentEmail && <p className="mt-1 text-xs text-rose-500">{errors.parentEmail.message}</p>}
          </div>
          {(!editStudent || !editStudent.parentEmail) && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Password</label>
              <input
                {...register('password')}
                type="password"
                placeholder={editStudent ? "Set password to create account" : "Min 6 chars"}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-4 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {errors.password && <p className="mt-1 text-xs text-rose-500">{errors.password.message}</p>}
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setIsOpen(false)} className="flex-1 rounded-xl border border-gray-200 dark:border-gray-700 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700">Cancel</button>
            <button type="submit" disabled={submitting} className="flex-1 rounded-xl bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60">
              {submitting ? 'Saving...' : editStudent ? 'Update' : 'Add Student'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Delete Student" size="sm">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-900/30">
            <Trash2 size={22} className="text-rose-600" />
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">Delete <strong>{deleteTarget?.name}</strong>?</p>
          <div className="flex gap-3">
            <button onClick={() => setDeleteTarget(null)} className="flex-1 rounded-xl border border-gray-200 dark:border-gray-700 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700">Cancel</button>
            <button onClick={handleDelete} className="flex-1 rounded-xl bg-rose-600 py-2 text-sm font-medium text-white hover:bg-rose-500">Delete</button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
};

export default StudentManagement;
