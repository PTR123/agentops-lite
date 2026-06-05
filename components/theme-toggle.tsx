'use client';

import { useState, useEffect } from 'react';
import { Moon, Sun, Monitor } from 'lucide-react';

export function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark' | 'auto'>('auto');

  useEffect(() => {
    // Load saved theme
    const savedTheme = localStorage.getItem('agentops-theme') || 'auto';
    setTheme(savedTheme as any);
    applyTheme(savedTheme);
  }, []);

  const applyTheme = (newTheme: string) => {
    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else if (newTheme === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      // Auto: follow system preference
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.classList.toggle('dark', isDark);
    }
  };

  const changeTheme = (newTheme: 'light' | 'dark' | 'auto') => {
    setTheme(newTheme);
    localStorage.setItem('agentops-theme', newTheme);
    applyTheme(newTheme);
  };

  return (
    <div className="flex gap-2">
      {[
        { id: 'light', icon: Sun, label: 'Light' },
        { id: 'dark', icon: Moon, label: 'Dark' },
        { id: 'auto', icon: Monitor, label: 'Auto' },
      ].map((t) => (
        <button
          key={t.id}
          onClick={() => changeTheme(t.id as any)}
          className={`p-2 rounded-lg transition-colors ${
            theme === t.id
              ? 'bg-blue-500 text-white'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
          }`}
          title={t.label}
        >
          <t.icon className="w-4 h-4" />
        </button>
      ))}
    </div>
  );
}