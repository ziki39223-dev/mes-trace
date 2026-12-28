import React from 'react';
import { LogOut, ListTodo, User, Sun, Moon, Factory, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

interface HeaderProps {
  onLogout: () => void;
  onOpenMES?: () => void;
  onBack?: () => void;
}

const Header: React.FC<HeaderProps> = ({ onLogout, onOpenMES, onBack }) => {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="bg-white shadow-sm border-b border-gray-200 dark:bg-gray-800 dark:border-gray-700">
      <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-lg">
            {onBack ? <Factory className="h-6 w-6 text-white" /> : <ListTodo className="h-6 w-6 text-white" />}
          </div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">
            {onBack ? 'MES 批次追溯' : 'TaskManager'}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          {onOpenMES && (
            <button
              onClick={onOpenMES}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:text-indigo-600 hover:bg-gray-100 rounded-lg transition-colors dark:text-gray-300 dark:hover:text-indigo-400 dark:hover:bg-gray-700"
              title="打开 MES 批次追溯看板"
            >
              <Factory className="h-5 w-5" />
              <span>MES 追溯</span>
            </button>
          )}
          {onBack && (
            <button
              onClick={onBack}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:text-indigo-600 hover:bg-gray-100 rounded-lg transition-colors dark:text-gray-300 dark:hover:text-indigo-400 dark:hover:bg-gray-700"
            >
              <ArrowLeft className="h-5 w-5" />
              <span>返回任务</span>
            </button>
          )}
          <button
            onClick={toggleTheme}
            className="flex items-center justify-center w-10 h-10 text-gray-600 hover:text-indigo-600 hover:bg-gray-100 rounded-lg transition-colors dark:text-gray-300 dark:hover:text-indigo-400 dark:hover:bg-gray-700"
            title={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
          >
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
            <User className="h-5 w-5" />
            <span className="font-medium">{user?.name}</span>
          </div>
          <button
            onClick={onLogout}
            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors dark:text-gray-300 dark:hover:text-red-400 dark:hover:bg-red-900/20"
          >
            <LogOut className="h-5 w-5" />
            <span>退出登录</span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
