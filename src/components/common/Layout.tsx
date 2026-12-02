import React, { useState } from 'react';
import Sidebar from './Sidebar';
import Navbar from './Navbar';

interface Props {
  children: React.ReactNode;
  title: string;
}

const Layout: React.FC<Props> = ({ children, title }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="relative flex h-screen bg-gray-50 dark:bg-gray-950 overflow-hidden">
      {/* Ambient animated background (decorative, doesn't affect layout/scroll) */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="bg-blob top-[-8rem] left-[-6rem] h-72 w-72 md:h-96 md:w-96 bg-indigo-400/10 dark:bg-indigo-600/10 animate-blob-float-slow" />
        <div className="bg-blob bottom-[-10rem] right-[-8rem] h-80 w-80 md:h-[26rem] md:w-[26rem] bg-violet-400/10 dark:bg-violet-600/10 animate-blob-float-slower" />
        <div className="bg-blob top-1/3 right-1/4 h-56 w-56 bg-cyan-400/5 dark:bg-cyan-500/5 animate-blob-float hidden md:block" />
      </div>

      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      
      {/* Mobile Sidebar overlay backdrop */}
      {mobileOpen && (
        <div 
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
        />
      )}

      <div className="relative flex flex-1 flex-col min-w-0 h-screen overflow-hidden">
        <Navbar title={title} onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 md:p-6 overflow-y-auto animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
