// src/pages/admin/TeacherManagement.tsx
import React, { useEffect, useState, useMemo, useRef } from 'react';
import { Plus, Pencil, Trash2, Check, Download, Upload } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import Layout from '../../components/common/Layout';
import DataTable from '../../components/common/DataTable';
import type { Column } from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { collection, onSnapshot, doc, setDoc, deleteDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { deleteTeacher, updateTeacher } from '../../firebase/firestore';
import { createUser } from '../../firebase/auth';
import type { Teacher, User } from '../../types';
import clsx from 'clsx';
import { exportToCSV, parseCSV } from '../../utils/exportUtils';

const CLASS_OPTIONS = ['9th','10th','11th','12th'].map(cls => `${cls}-A`);

const schema = z.object({
  name: z.string().min(2, 'Name required'),
  email: z.string().email('Valid email required'),
  password: z.string().min(6, 'Min 6 characters').optional().or(z.literal('')),
  role: z.enum(['teacher', 'admin']),
  subject: z.string().optional(),
  phone: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.role === 'teacher' && (!data.subject || data.subject.trim() === '')) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Subject is required for teachers',
      path: ['subject'],
    });
  }
});

type FormData = z.infer<typeof schema>;

const TeacherManagement: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [assignTarget, setAssignTarget] = useState<any | null>(null);
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema) as never,
    defaultValues: {
      role: 'teacher',
    }
  });

  const selectedRole = watch('role');

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      setUsers(snap.docs.map(d => d.data() as User));
    });
    const unsubTeachers = onSnapshot(collection(db, 'teachers'), (snap) => {
      setTeachers(snap.docs.map(d => d.data() as Teacher));
      setLoading(false);
    });
    return () => {
      unsubUsers();
      unsubTeachers();
    };
  }, []);

  const staff = useMemo(() => {
    const staffUsers = users.filter(u => u.role === 'teacher' || u.role === 'admin');
    return staffUsers.map(user => {
      const teacherData = teachers.find(t => t.teacherId === user.uid);
      return {
        id: user.uid,
        uid: user.uid,
        teacherId: user.uid,
        name: user.name,
        email: user.email,
        role: user.role,
        subject: user.role === 'admin' ? 'Administrator' : (teacherData?.subject || 'N/A'),
        assignedClasses: teacherData?.assignedClasses || [],
        phone: teacherData?.phone || '',
      };
    });
  }, [users, teachers]);

  const openAdd = () => {
    setEditTarget(null);
    reset({
      name: '',
      email: '',
      password: '',
      role: 'teacher',
      subject: '',
      phone: '',
    });
    setIsOpen(true);
  };

  const openEdit = (t: any) => {
    setEditTarget(t);
    reset({
      name: t.name,
      email: t.email,
      role: t.role,
      subject: t.role === 'admin' ? '' : t.subject,
      phone: t.phone,
    });
    setIsOpen(true);
  };

  const onSubmit = async (data: FormData) => {
    setSubmitting(true);
    try {
      if (editTarget) {
        // Update user profile in `/users`
        await updateDoc(doc(db, 'users', editTarget.uid), {
          name: data.name,
          role: data.role,
        });

        if (data.role === 'teacher') {
          // If role is teacher, upsert teacher document
          await setDoc(doc(db, 'teachers', editTarget.uid), {
            teacherId: editTarget.uid,
            name: data.name,
            email: data.email,
            subject: data.subject || '',
            phone: data.phone || '',
            assignedClasses: editTarget.assignedClasses || [],
          });
        } else {
          // If role is admin, remove from teachers collection
          await deleteDoc(doc(db, 'teachers', editTarget.uid));
        }
        toast.success('Staff member updated!');
      } else {
        if (!data.password || data.password.length < 6) {
          toast.error('Password must be at least 6 characters for new staff members.');
          setSubmitting(false);
          return;
        }
        // Create user in Auth & Firestore
        await createUser(data.email, data.password, data.name, data.role, {
          subject: data.subject,
          phone: data.phone,
        });
        toast.success('Staff member added!');
      }
      setIsOpen(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally { setSubmitting(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteTeacher(deleteTarget.uid);
      toast.success('Staff member deleted');
      setDeleteTarget(null);
    } catch { toast.error('Delete failed'); }
  };

  const handleAssignClasses = async () => {
    if (!assignTarget) return;
    try {
      await updateTeacher(assignTarget.uid, { assignedClasses: selectedClasses });
      toast.success('Classes assigned!');
      setAssignTarget(null);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed to assign classes');
    }
  };

  const handleExportCSV = () => {
    const headers = ['Name', 'Email', 'Role', 'Subject', 'Assigned Classes', 'Phone'];
    const rows = staff.map(member => [
      member.name,
      member.email,
      member.role === 'admin' ? 'Admin / Principal' : 'Teacher',
      member.subject || 'N/A',
      member.assignedClasses.join('; ') || 'None',
      member.phone || '',
    ]);
    exportToCSV('Staff_Members', headers, rows);
  };

  const handleCSVImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const rows = parseCSV(text);
      let importedCount = 0;
      
      for (const r of rows) {
        const name = r.name || r.Name || '';
        const email = r.email || r.Email || '';
        const role = (r.role || r.Role || 'teacher').toLowerCase() as 'teacher' | 'admin';
        const subject = r.subject || r.Subject || '';
        const phone = r.phone || r.Phone || '';
        const password = r.password || r.Password || '123456';

        if (!name || !email) continue;

        // Create user in Auth & Firestore
        await createUser(email, password, name, role, {
          subject: role === 'teacher' ? subject : '',
          phone,
        });
        importedCount++;
      }
      toast.success(`${importedCount} staff members imported!`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'CSV import failed');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const columns: Column<Record<string, unknown>>[] = [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'email', label: 'Email', sortable: true },
    {
      key: 'role',
      label: 'Role',
      sortable: true,
      render: (row) => (
        <span className={clsx(
          'rounded-full px-2 py-0.5 text-xs font-semibold',
          row.role === 'admin'
            ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/30 dark:text-purple-400'
            : 'bg-blue-100 text-blue-800 dark:bg-blue-950/30 dark:text-blue-400'
        )}>
          {row.role === 'admin' ? 'Admin / Principal' : 'Teacher'}
        </span>
      )
    },
    { key: 'subject', label: 'Subject', sortable: true },
    {
      key: 'assignedClasses',
      label: 'Classes',
      render: (row) => {
        if (row.role === 'admin') {
          return <span className="text-xs text-gray-400">All (Admin)</span>;
        }
        const classes = (row.assignedClasses as string[]) || [];
        return (
          <div className="flex flex-wrap gap-1">
            {classes.slice(0, 3).map(c => (
              <span key={c} className="rounded bg-indigo-100 dark:bg-indigo-900/30 px-1.5 py-0.5 text-xs text-indigo-700 dark:text-indigo-300">{c.split('-')[0]}</span>
            ))}
            {classes.length > 3 && <span className="text-xs text-gray-400">+{classes.length - 3}</span>}
            {classes.length === 0 && <span className="text-xs text-gray-400">None</span>}
          </div>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => {
        const t = row as any;
        return (
          <div className="flex gap-1">
            <button onClick={() => openEdit(t)} className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors">
              <Pencil size={14} />
            </button>
            {t.role === 'teacher' && (
              <button onClick={() => { setAssignTarget(t); setSelectedClasses(t.assignedClasses || []); }} className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-colors text-xs font-medium">
                Assign
              </button>
            )}
            <button onClick={() => setDeleteTarget(t)} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors">
              <Trash2 size={14} />
            </button>
          </div>
        );
      },
    },
  ];

  if (loading) return <Layout title="Staff"><LoadingSpinner className="mt-20" /></Layout>;

  return (
    <Layout title="Staff Management">
      <div className="space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Staff Members</h2>
            <p className="text-sm text-gray-500">{staff.length} registered</p>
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
            <button
              onClick={openAdd}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 transition-colors shadow"
            >
              <Plus size={16} />
              Add Staff Member
            </button>
          </div>
        </div>

        {/* CSV template hint */}
        <div className="rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 px-4 py-3 text-xs text-blue-700 dark:text-blue-300">
          <strong>CSV Format:</strong> name, email, role (teacher/admin), subject (required for teachers), phone (optional), password (optional)
        </div>

        <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
          <DataTable
            columns={columns}
            data={staff as unknown as Record<string, unknown>[]}
            searchable
            searchPlaceholder="Search staff..."
            searchKeys={['name', 'email', 'subject', 'role'] as never[]}
            emptyMessage="No staff members found. Add your first member."
          />
        </div>
      </div>

      {/* Add/Edit Modal */}
      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title={editTarget ? 'Edit Staff Member' : 'Add Staff Member'} size="md">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Role</label>
            <select
              {...register('role')}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-4 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="teacher">Teacher</option>
              <option value="admin">Admin / Principal</option>
            </select>
            {errors.role && <p className="mt-1 text-xs text-rose-500">{errors.role.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Full Name</label>
            <input
              {...register('name')}
              type="text"
              placeholder="John Doe"
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-4 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-500">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
            <input
              {...register('email')}
              type="email"
              disabled={!!editTarget}
              placeholder="john@school.edu"
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-4 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
            />
            {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email.message}</p>}
          </div>

          {!editTarget && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Password</label>
              <input
                {...register('password')}
                type="password"
                placeholder="Min 6 chars"
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-4 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {errors.password && <p className="mt-1 text-xs text-rose-500">{errors.password.message}</p>}
            </div>
          )}

          {selectedRole === 'teacher' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Subject</label>
              <input
                {...register('subject')}
                type="text"
                placeholder="e.g. Mathematics"
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-4 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {errors.subject && <p className="mt-1 text-xs text-rose-500">{errors.subject.message}</p>}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Phone (optional)</label>
            <input
              {...register('phone')}
              type="tel"
              placeholder="+91 9876543210"
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-4 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {errors.phone && <p className="mt-1 text-xs text-rose-500">{errors.phone.message}</p>}
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setIsOpen(false)} className="flex-1 rounded-xl border border-gray-200 dark:border-gray-700 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="flex-1 rounded-xl bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-500 transition-colors disabled:opacity-60">
              {submitting ? 'Saving...' : editTarget ? 'Update' : 'Add Staff Member'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Classes Modal */}
      <Modal isOpen={!!assignTarget} onClose={() => setAssignTarget(null)} title={`Assign Classes — ${assignTarget?.name}`} size="lg">
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">Select the classes this teacher will manage:</p>
          <div className="grid grid-cols-4 gap-2 max-h-64 overflow-y-auto mb-4">
            {CLASS_OPTIONS.map(cls => (
              <button
                key={cls}
                onClick={() => setSelectedClasses(prev =>
                  prev.includes(cls) ? prev.filter(c => c !== cls) : [...prev, cls]
                )}
                className={clsx(
                  'rounded-lg py-2 text-xs font-medium transition-colors border',
                  selectedClasses.includes(cls)
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-indigo-400'
                )}
              >
                Class {cls.split('-')[0]}
              </button>
            ))}
          </div>
          <div className="flex gap-3">
            <button onClick={() => setAssignTarget(null)} className="flex-1 rounded-xl border border-gray-200 dark:border-gray-700 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700">
              Cancel
            </button>
            <button onClick={handleAssignClasses} className="flex-1 rounded-xl bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-500 flex items-center justify-center gap-2">
              <Check size={14} /> Save Assignment
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Delete Staff Member" size="sm">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-900/30">
            <Trash2 size={22} className="text-rose-600" />
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? This action cannot be undone.
          </p>
          <div className="flex gap-3">
            <button onClick={() => setDeleteTarget(null)} className="flex-1 rounded-xl border border-gray-200 dark:border-gray-700 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700">
              Cancel
            </button>
            <button onClick={handleDelete} className="flex-1 rounded-xl bg-rose-600 py-2 text-sm font-medium text-white hover:bg-rose-500">
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
};

export default TeacherManagement;
