// src/pages/admin/AuditLogsPage.tsx
import React, { useEffect, useState } from 'react';
import { FileText, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/common/Layout';
import DataTable from '../../components/common/DataTable';
import type { Column } from '../../components/common/DataTable';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Modal from '../../components/common/Modal';
import { getAuditLogs, deleteAuditLog, clearAuditLogs } from '../../firebase/firestore';
import type { AuditLog } from '../../types';

const ACTION_COLORS: Record<string, string> = {
  ADD_TEACHER: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  DELETE_TEACHER: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
  UPDATE_TEACHER: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  ADD_STUDENT: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  DELETE_STUDENT: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
  UPDATE_STUDENT: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  TEACHER_ATTENDANCE: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
  STUDENT_ATTENDANCE: 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400',
};

const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<AuditLog | null>(null);
  const [clearAllConfirm, setClearAllConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    getAuditLogs().then(l => { setLogs(l); setLoading(false); });
  }, []);

  const handleDelete = async () => {
    if (!deleteTarget || !deleteTarget.id) return;
    setDeleting(true);
    try {
      await deleteAuditLog(deleteTarget.id);
      toast.success('Log deleted successfully');
      setDeleteTarget(null);
      const l = await getAuditLogs();
      setLogs(l);
    } catch {
      toast.error('Failed to delete log');
    } finally {
      setDeleting(false);
    }
  };

  const handleClearAll = async () => {
    setDeleting(true);
    try {
      await clearAuditLogs();
      toast.success('All logs cleared successfully');
      setClearAllConfirm(false);
      const l = await getAuditLogs();
      setLogs(l);
    } catch {
      toast.error('Failed to clear logs');
    } finally {
      setDeleting(false);
    }
  };

  const columns: Column<Record<string, unknown>>[] = [
    {
      key: 'timestamp', label: 'Time', sortable: true,
      render: r => {
        const d = r.timestamp as Date;
        return d ? new Date(d).toLocaleString() : '—';
      }
    },
    {
      key: 'action', label: 'Action',
      render: r => (
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ACTION_COLORS[String(r.action)] || 'bg-gray-100 text-gray-600'}`}>
          {String(r.action).replace(/_/g, ' ')}
        </span>
      )
    },
    { key: 'targetId', label: 'Target ID' },
    { key: 'details', label: 'Details' },
    {
      key: 'actions',
      label: 'Actions',
      render: r => {
        const log = r as unknown as AuditLog;
        return (
          <button
            onClick={() => setDeleteTarget(log)}
            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors"
            title="Delete Log"
          >
            <Trash2 size={14} />
          </button>
        );
      }
    }
  ];

  if (loading) return <Layout title="Audit Logs"><LoadingSpinner className="mt-20" /></Layout>;

  return (
    <Layout title="Audit Logs">
      <div className="space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-50 dark:bg-indigo-900/30 p-2">
              <FileText size={20} className="text-indigo-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">System Audit Logs</h2>
              <p className="text-sm text-gray-500">{logs.length} events recorded</p>
            </div>
          </div>
          {logs.length > 0 && (
            <button
              onClick={() => setClearAllConfirm(true)}
              className="flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2 text-sm font-medium text-white transition-colors shadow"
            >
              <Trash2 size={15} />
              Clear Logs
            </button>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
          <DataTable
            columns={columns}
            data={logs as unknown as Record<string, unknown>[]}
            searchable
            searchPlaceholder="Search logs..."
            searchKeys={['action', 'details', 'targetId'] as never[]}
            emptyMessage="No audit logs found."
          />
        </div>
      </div>

      {/* Delete Single Log Modal */}
      <Modal isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Delete Audit Log" size="sm">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-900/30">
            <Trash2 size={22} className="text-rose-600" />
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Are you sure you want to delete this log entry? This action cannot be undone.
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
              className="flex-1 rounded-xl border border-gray-200 dark:border-gray-700 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="flex-1 rounded-xl bg-rose-600 py-2 text-sm font-medium text-white hover:bg-rose-500 transition-colors disabled:opacity-50"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Clear All Logs Modal */}
      <Modal isOpen={clearAllConfirm} onClose={() => setClearAllConfirm(false)} title="Clear Audit Logs" size="sm">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-900/30">
            <Trash2 size={22} className="text-rose-600" />
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Are you sure you want to clear <strong>all</strong> audit logs? This action cannot be undone.
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => setClearAllConfirm(false)}
              disabled={deleting}
              className="flex-1 rounded-xl border border-gray-200 dark:border-gray-700 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleClearAll}
              disabled={deleting}
              className="flex-1 rounded-xl bg-rose-600 py-2 text-sm font-medium text-white hover:bg-rose-500 transition-colors disabled:opacity-50"
            >
              {deleting ? 'Clearing...' : 'Clear All'}
            </button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
};

export default AuditLogsPage;
