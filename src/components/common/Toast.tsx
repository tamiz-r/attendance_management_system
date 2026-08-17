import React, { useEffect } from 'react';
import { CheckCircle, AlertTriangle, XCircle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastProps {
  message: string;
  type: ToastType;
  onClose: () => void;
  duration?: number;
}

const Toast: React.FC<ToastProps> = ({ 
  message, 
  type, 
  onClose, 
  duration = 4000 
}) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, duration);
    
    return () => clearTimeout(timer);
  }, [onClose, duration]);

  const typeConfig = {
    success: {
      bg: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60',
      text: 'text-emerald-800 dark:text-emerald-200',
      icon: <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
    },
    error: {
      bg: 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/60',
      text: 'text-red-800 dark:text-red-200',
      icon: <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
    },
    warning: {
      bg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60',
      text: 'text-amber-800 dark:text-amber-200',
      icon: <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
    },
    info: {
      bg: 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/60',
      text: 'text-indigo-800 dark:text-indigo-200',
      icon: <Info className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
    }
  };

  const config = typeConfig[type];

  return (
    <div className={`fixed bottom-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-lg border shadow-lg max-w-sm w-full animate-bounce-short glass-panel ${config.bg} ${config.text}`}>
      <div>{config.icon}</div>
      <div className="flex-1 text-sm font-medium">{message}</div>
      <button 
        onClick={onClose}
        className="p-1 rounded-full hover:bg-slate-200/50 dark:hover:bg-slate-700/50 transition-colors"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

export default Toast;
