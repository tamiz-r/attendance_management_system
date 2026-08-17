import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Wrench, LogOut, ArrowRight, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';

const MaintenancePage: React.FC = () => {
  const { maintenanceMode, user, logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    // If maintenance mode is NOT active, redirect back to start
    if (!maintenanceMode) {
      navigate('/', { replace: true });
    }
    // If maintenance mode is active, but the user is an admin, let them proceed
    else if (user?.role === 'admin') {
      navigate('/admin', { replace: true });
    }
  }, [maintenanceMode, user, navigate]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      toast.success('Signed out successfully');
      navigate('/login');
    } catch (err) {
      toast.error('Logout failed');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-slate-900 to-indigo-950 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background glowing decorations */}
      <div className="absolute top-1/4 left-1/4 h-80 w-80 rounded-full bg-indigo-500/10 blur-[100px] animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 h-80 w-80 rounded-full bg-violet-500/10 blur-[100px] animate-pulse" style={{ animationDelay: '1.5s' }} />

      <div className="relative w-full max-w-lg">
        {/* Main maintenance card */}
        <div className="rounded-3xl bg-white/5 backdrop-blur-2xl border border-white/10 shadow-2xl p-8 text-center md:p-10">
          
          {/* Animated Header Icon */}
          <div className="relative inline-flex items-center justify-center h-20 w-20 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 shadow-xl shadow-orange-500/20 mb-6">
            <Wrench size={38} className="text-white animate-bounce" style={{ animationDuration: '3s' }} />
            <div className="absolute -top-1 -right-1 flex h-4 w-4">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-500"></span>
            </div>
          </div>

          {/* Titles */}
          <span className="inline-block px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-400 bg-amber-500/10 rounded-full mb-3 border border-amber-500/20">
            System Offline
          </span>
          
          <h1 className="text-3xl font-bold text-white mb-3 tracking-tight">
            Under Scheduled Maintenance
          </h1>
          
          <p className="text-sm text-gray-400 max-w-sm mx-auto mb-8 leading-relaxed">
            Kalam Tuition Centre is currently undergoing scheduled upgrades to optimize database performance and speed. We will be back online shortly!
          </p>

          {/* Dynamic Content Panel based on logged-in state */}
          <div className="rounded-2xl bg-white/5 border border-white/10 p-5 mb-8 text-left">
            {user ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-white/5 text-gray-400 mt-0.5 animate-pulse">
                    <ShieldAlert size={16} />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-gray-300">Access Restricted</h3>
                    <p className="text-xs text-gray-400 mt-0.5 leading-normal">
                      Only administrators can access the system during maintenance. Your current account does not have authorization.
                    </p>
                  </div>
                </div>
                
                <div className="border-t border-white/10 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">{user.name}</p>
                    <p className="text-gray-400 truncate mt-0.5">{user.email} ({user.role})</p>
                  </div>
                  
                  <button
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="flex-shrink-0 flex items-center justify-center gap-2 rounded-xl bg-white/10 border border-white/15 px-4 py-2.5 font-semibold text-white hover:bg-white/15 hover:border-white/25 transition-all disabled:opacity-50"
                  >
                    <LogOut size={14} />
                    <span>{isLoggingOut ? 'Signing out...' : 'Sign Out'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-center py-2">
                <p className="text-xs text-gray-400">
                  Are you an administrator? Sign in to access your controls.
                </p>
                <button
                  onClick={() => navigate('/login')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-50 hover:to-violet-500 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all hover:shadow-indigo-500/35"
                >
                  <span>Go to Admin Login</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>

          <p className="text-[11px] text-gray-500">
            © 2026 Kalam Tuition Centre. If you need urgent assistance, please contact technical support.
          </p>
        </div>
      </div>
    </div>
  );
};

export default MaintenancePage;
