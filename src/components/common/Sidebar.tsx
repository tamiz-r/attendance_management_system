// src/components/common/Sidebar.tsx
import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import clsx from 'clsx';
import {
  LayoutDashboard, GraduationCap, ClipboardCheck,
  BarChart3, BookOpen, LogOut, ChevronLeft, ChevronRight,
  UserCheck, Award,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import logoImg from '../../assets/logo.jpg';

interface NavItem {
  label: string;
  to: string;
  icon: React.ElementType;
}

const adminNav: NavItem[] = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard },
  { label: 'Staff', to: '/admin/teachers', icon: UserCheck },
  { label: 'Students', to: '/admin/students', icon: GraduationCap },
  { label: 'Teacher Attendance', to: '/admin/teacher-attendance', icon: ClipboardCheck },
  { label: 'Student Attendance', to: '/admin/student-attendance', icon: BarChart3 },
  { label: 'Marks', to: '/marks', icon: Award },
];

const teacherNav: NavItem[] = [
  { label: 'Dashboard', to: '/teacher', icon: LayoutDashboard },
  { label: 'Mark Attendance', to: '/teacher/mark', icon: ClipboardCheck },
  { label: 'Reports', to: '/teacher/reports', icon: BarChart3 },
  { label: 'Marks', to: '/marks', icon: Award },
];

const studentNav: NavItem[] = [
  { label: 'Dashboard', to: '/student', icon: LayoutDashboard },
  { label: 'My Attendance', to: '/student/attendance', icon: BookOpen },
  { label: 'Marks', to: '/marks', icon: Award },
];

const navByRole = { admin: adminNav, teacher: teacherNav, student: studentNav };

interface SidebarProps {
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, setMobileOpen }) => {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  const nav = user ? navByRole[user.role] : [];

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
  };

  const roleLabel = {
    admin: 'Principal',
    teacher: 'Teacher',
    student: 'Student',
  };


  return (
    <aside
      className={clsx(
        'flex flex-col h-screen glass-surface border-r border-gray-200 dark:border-gray-800 transition-all duration-300 shadow-xl',
        'fixed inset-y-0 left-0 z-50 md:sticky md:translate-x-0 top-0',
        mobileOpen ? 'translate-x-0' : '-translate-x-full',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Logo */}
      <div className={clsx(
        'flex items-center gap-3 px-4 py-4 border-b border-gray-100 dark:border-gray-800',
        collapsed && 'justify-center'
      )}>
        <div className="icon-chip-3d flex-shrink-0 h-10 w-10 bg-white border border-gray-200 dark:border-gray-800 p-0.5 overflow-hidden">
          <img src={logoImg} alt="Kalam" className="h-full w-full object-contain rounded-lg" />
        </div>
        {!collapsed && (
          <div className="flex-1">
            <p className="text-sm font-bold text-gray-900 dark:text-white leading-tight">Kalam</p>
            <p className="text-xs text-gray-400">Tuition Centre</p>
          </div>
        )}
      </div>

      {/* User badge */}
      {!collapsed && user && (
        <div className="mx-3 mt-4 rounded-xl bg-gray-50 dark:bg-gray-800 p-3">
          <div className={clsx('text-xs font-semibold uppercase tracking-wider mb-0.5',
            user.role === 'admin' ? 'text-violet-600' :
            user.role === 'teacher' ? 'text-emerald-600' : 'text-amber-500'
          )}>
            {roleLabel[user.role]}
          </div>
          <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{user.name}</p>
          <p className="text-xs text-gray-400 truncate">{user.email}</p>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-0.5">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to.split('/').length === 2}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              clsx(
                'relative flex items-center gap-3 rounded-xl px-3 py-3 md:py-2.5 text-sm font-medium transition-all duration-200',
                isActive
                  ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 shadow-[inset_0_0_0_1px_rgba(99,102,241,0.25)] translate-x-0.5'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white hover:translate-x-0.5',
                collapsed && 'justify-center'
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-gradient-to-b from-indigo-500 to-violet-500" />
                )}
                <item.icon size={18} className="flex-shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom */}
      <div className="border-t border-gray-100 dark:border-gray-800 p-2 space-y-0.5">
        <button
          onClick={handleLogout}
          className={clsx(
            'w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors',
            collapsed && 'justify-center'
          )}
        >
          <LogOut size={18} />
          {!collapsed && <span>Logout</span>}
        </button>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className={clsx(
            'w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors md:flex hidden',
            collapsed && 'justify-center'
          )}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
