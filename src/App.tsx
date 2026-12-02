// src/App.tsx
import React, { Suspense, lazy, Component, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import ProtectedRoute from './routes/ProtectedRoute';
import LoadingSpinner from './components/common/LoadingSpinner';

// Error Boundary for Firebase init failures
class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: string }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-gray-950 via-indigo-950 to-violet-950 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 p-8 text-center">
            <div className="text-4xl mb-4">⚙️</div>
            <h1 className="text-xl font-bold text-white mb-2">Firebase Configuration Required</h1>
            <p className="text-sm text-gray-400 mb-4">
              Please add your Firebase credentials to the <code className="bg-white/10 px-1.5 py-0.5 rounded text-indigo-300">.env</code> file.
            </p>
            <div className="text-left rounded-xl bg-black/30 p-4 text-xs text-gray-300 font-mono space-y-1">
              <p>VITE_FIREBASE_API_KEY=your_key</p>
              <p>VITE_FIREBASE_AUTH_DOMAIN=...</p>
              <p>VITE_FIREBASE_PROJECT_ID=...</p>
              <p>VITE_FIREBASE_STORAGE_BUCKET=...</p>
              <p>VITE_FIREBASE_MESSAGING_SENDER_ID=...</p>
              <p>VITE_FIREBASE_APP_ID=...</p>
            </div>
            <p className="text-xs text-gray-500 mt-4">After updating .env, restart the dev server with <code className="bg-white/10 px-1 rounded">npm run dev</code></p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}


// Lazy load pages
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const MaintenancePage = lazy(() => import('./pages/auth/MaintenancePage'));

// Admin
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const TeacherManagement = lazy(() => import('./pages/admin/TeacherManagement'));
const StudentManagement = lazy(() => import('./pages/admin/StudentManagement'));
const TeacherAttendancePage = lazy(() => import('./pages/admin/TeacherAttendancePage'));
const StudentAttendanceMonitor = lazy(() => import('./pages/admin/StudentAttendanceMonitor'));

// Teacher
const TeacherDashboard = lazy(() => import('./pages/teacher/TeacherDashboard'));
const MarkAttendancePage = lazy(() => import('./pages/teacher/MarkAttendancePage'));
const TeacherReportsPage = lazy(() => import('./pages/teacher/TeacherReportsPage'));

// Student
const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard'));
const AttendanceHistoryPage = lazy(() => import('./pages/student/AttendanceHistoryPage'));

// Shared
const MarksPage = lazy(() => import('./pages/marks/MarksPage'));


const SuspenseFallback = () => (
  <div className="flex h-screen items-center justify-center bg-gray-50 dark:bg-gray-950">
    <LoadingSpinner size="lg" />
  </div>
);

const App: React.FC = () => (
  <ErrorBoundary>
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Toaster
            position="top-right"
            toastOptions={{
              className: 'text-sm',
              style: { borderRadius: '12px', background: '#1f2937', color: '#f9fafb' },
              success: { iconTheme: { primary: '#10b981', secondary: '#f9fafb' } },
              error: { iconTheme: { primary: '#f43f5e', secondary: '#f9fafb' } },
            }}
          />
          <Suspense fallback={<SuspenseFallback />}>
            <Routes>
              {/* Public */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/maintenance" element={<MaintenancePage />} />
              <Route path="/" element={<Navigate to="/login" replace />} />

              {/* Admin Routes */}
              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/teachers" element={<TeacherManagement />} />
                <Route path="/admin/students" element={<StudentManagement />} />
                <Route path="/admin/teacher-attendance" element={<TeacherAttendancePage />} />
                <Route path="/admin/student-attendance" element={<StudentAttendanceMonitor />} />
              </Route>

              {/* Teacher Routes */}
              <Route element={<ProtectedRoute allowedRoles={['teacher']} />}>
                <Route path="/teacher" element={<TeacherDashboard />} />
                <Route path="/teacher/mark" element={<MarkAttendancePage />} />
                <Route path="/teacher/reports" element={<TeacherReportsPage />} />
              </Route>

              {/* Student Routes */}
              <Route element={<ProtectedRoute allowedRoles={['student']} />}>
                <Route path="/student" element={<StudentDashboard />} />
                <Route path="/student/attendance" element={<AttendanceHistoryPage />} />
              </Route>

              {/* Shared Routes */}
              <Route element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student']} />}>
                <Route path="/marks" element={<MarksPage />} />
              </Route>


              {/* Catch all */}
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  </ErrorBoundary>
);

export default App;
