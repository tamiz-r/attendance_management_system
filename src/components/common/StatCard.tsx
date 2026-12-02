// src/components/common/StatCard.tsx
import React from 'react';
import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';
import Tilt3D from './Tilt3D';

interface Props {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  color: 'indigo' | 'emerald' | 'amber' | 'rose' | 'violet' | 'cyan';
  trend?: { value: number; label: string };
}

const colorMap = {
  indigo: { bg: 'bg-indigo-50 dark:bg-indigo-900/20', icon: 'bg-indigo-600', text: 'text-indigo-600' },
  emerald: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', icon: 'bg-emerald-600', text: 'text-emerald-600' },
  amber: { bg: 'bg-amber-50 dark:bg-amber-900/20', icon: 'bg-amber-500', text: 'text-amber-600' },
  rose: { bg: 'bg-rose-50 dark:bg-rose-900/20', icon: 'bg-rose-600', text: 'text-rose-600' },
  violet: { bg: 'bg-violet-50 dark:bg-violet-900/20', icon: 'bg-violet-600', text: 'text-violet-600' },
  cyan: { bg: 'bg-cyan-50 dark:bg-cyan-900/20', icon: 'bg-cyan-600', text: 'text-cyan-600' },
};

const StatCard: React.FC<Props> = ({ title, value, subtitle, icon: Icon, color, trend }) => {
  const c = colorMap[color];
  return (
    <Tilt3D max={6} scale={1.015} className="tilt-card p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">{title}</p>
          <p className="mt-1 text-3xl font-bold text-gray-900 dark:text-white">{value}</p>
          {subtitle && (
            <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">{subtitle}</p>
          )}
          {trend && (
            <div className={clsx('mt-2 flex items-center gap-1 text-xs font-medium', c.text)}>
              <span>{trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)}%</span>
              <span className="text-gray-400">{trend.label}</span>
            </div>
          )}
        </div>
        <div className={clsx('icon-chip-3d h-12 w-12', c.bg)} style={{ transform: 'translateZ(30px)' }}>
          <Icon size={22} className={c.text} />
        </div>
      </div>
    </Tilt3D>
  );
};

export default StatCard;
