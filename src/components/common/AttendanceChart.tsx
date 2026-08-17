// src/components/common/AttendanceChart.tsx
import React from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts';
import type { ChartData } from '../../types';

interface BarProps {
  data: ChartData[];
  title?: string;
}

interface PieProps {
  present: number;
  absent: number;
  late: number;
  leave: number;
  title?: string;
}

const STATUS_COLORS = {
  present: '#10b981',
  absent: '#f43f5e',
  late: '#f59e0b',
  leave: '#8354f5',
};

export const AttendanceBarChart: React.FC<BarProps> = ({ data, title }) => (
  <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
    {title && <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">{title}</h3>}
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-gray-700" />
        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} />
        <Tooltip
          contentStyle={{
            backgroundColor: '#171a28',
            border: '1px solid #383e54',
            borderRadius: '10px',
            color: '#f9fafb',
          }}
        />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="present" fill={STATUS_COLORS.present} radius={[4, 4, 0, 0]} name="Present" />
        <Bar dataKey="absent" fill={STATUS_COLORS.absent} radius={[4, 4, 0, 0]} name="Absent" />
        <Bar dataKey="late" fill={STATUS_COLORS.late} radius={[4, 4, 0, 0]} name="Late" />
        <Bar dataKey="leave" fill={STATUS_COLORS.leave} radius={[4, 4, 0, 0]} name="Leave" />
      </BarChart>
    </ResponsiveContainer>
  </div>
);

const PIE_COLORS = [STATUS_COLORS.present, STATUS_COLORS.absent, STATUS_COLORS.late, STATUS_COLORS.leave];

export const AttendancePieChart: React.FC<PieProps> = ({ present, absent, late, leave, title }) => {
  const data = [
    { name: 'Present', value: present },
    { name: 'Absent', value: absent },
    { name: 'Late', value: late },
    { name: 'Leave', value: leave },
  ].filter((d) => d.value > 0);

  const total = present + absent + late + leave;
  const pct = total > 0 ? Math.round((present / total) * 100) : 0;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
      {title && <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">{title}</h3>}
      <div className="flex items-center gap-6">
        <ResponsiveContainer width={160} height={160}>
          <PieChart>
            <Pie data={data} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value">
              {data.map((_, i) => (
                <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: '#171a28',
                border: '1px solid #383e54',
                borderRadius: '10px',
                color: '#f9fafb',
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="space-y-2 flex-1">
          <div className="text-center">
            <p className="text-3xl font-bold text-emerald-500">{pct}%</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Attendance</p>
          </div>
          {[
            { label: 'Present', value: present, color: 'bg-emerald-500' },
            { label: 'Absent', value: absent, color: 'bg-rose-500' },
            { label: 'Late', value: late, color: 'bg-amber-400' },
            { label: 'Leave', value: leave, color: 'bg-indigo-500' },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-2 text-xs">
              <div className={`h-2 w-2 rounded-full ${item.color}`} />
              <span className="text-gray-600 dark:text-gray-400">{item.label}</span>
              <span className="ml-auto font-semibold text-gray-800 dark:text-gray-200">{item.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
