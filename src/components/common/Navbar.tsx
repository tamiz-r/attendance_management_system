import React from 'react';
import { Moon, Sun, Menu } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';

interface NavbarProps {
  title: string;
  onMenuClick: () => void;
}

const Navbar: React.FC<NavbarProps> = ({ title, onMenuClick }) => {
  const { dark, toggleDark } = useTheme();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl px-4 md:px-6">
      <button
        onClick={onMenuClick}
        className="rounded-xl p-2.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-90 transition-all md:hidden"
        title="Open menu"
      >
        <Menu size={20} />
      </button>

      <h1 className="flex-1 text-base md:text-lg font-semibold text-gray-900 dark:text-white truncate">{title}</h1>

      <div className="flex items-center gap-2">
        <button
          onClick={toggleDark}
          className="rounded-xl p-2.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-90 hover:rotate-12 transition-all"
          title={dark ? 'Light mode' : 'Dark mode'}
        >
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
    </header>
  );
};

export default Navbar;
