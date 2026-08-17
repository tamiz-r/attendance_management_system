// src/components/common/LoadingSpinner.tsx
import React from 'react';
import clsx from 'clsx';

interface Props {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizes = { sm: 'h-4 w-4', md: 'h-8 w-8', lg: 'h-16 w-16' };

const LoadingSpinner: React.FC<Props> = ({ size = 'md', className }) => (
  <div className={clsx('flex items-center justify-center', className)}>
    <div
      className={clsx(
        'animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600',
        sizes[size]
      )}
    />
  </div>
);

export default LoadingSpinner;
