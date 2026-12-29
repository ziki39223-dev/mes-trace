import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { ListTodo, CheckCircle, Clock, Circle, Search, ArrowUpDown, ChevronLeft, ChevronRight, SkipBack, SkipForward } from 'lucide-react';
import Header from '../components/Header';
import TaskCard from '../components/TaskCard';
import TaskForm from '../components/TaskForm';
import TagList from '../components/TagList';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { tasksAPI, tagsAPI } from '../api';
import type { Task, Tag, TaskStatus } from '../types';

interface DashboardProps {
  onOpenMES?: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ onOpenMES }) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [filterStatus, setFilterStatus] = useState<TaskStatus | 'ALL'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; taskId: number | null }>({ isOpen: false, taskId: null });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [limit] = useState(10);
  const { logout } = useAuth();

  useEffect(() => {
    fetchTasks();
    fetchTags();
  }, [filterStatus, page, searchQuery, sortBy, sortOrder]);

  const fetchTasks = async () => {
    setIsLoading(true);
    try {
      const params: any = {
        page,
        limit,
        sortBy,
        sortOrder,
      };

      if (filterStatus !== 'ALL') {
        params.status = filterStatus;
      }

      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      const response = await tasksAPI.getAll(params);
      setTasks(response.tasks);
      setTotal(response.total);
    } catch (error) {
      toast.error('获取任务失败');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTags = async () => {
    try {
      const fetchedTags = await tagsAPI.getAll();
      setTags(fetchedTags);
    } catch (error) {
      toast.error('获取标签失败');
    }
  };

  const handleDeleteTask = (taskId: number) => {
    setDeleteModal({ isOpen: true, taskId });
  };

  const confirmDeleteTask = async () => {
    if (!deleteModal.taskId) return;
    try {
      await tasksAPI.delete(deleteModal.taskId);
      fetchTasks();
      toast.success('任务删除成功');
    } catch (error) {
      toast.error('删除任务失败');
    } finally {
      setDeleteModal({ isOpen: false, taskId: null });
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
  };

  const handleSortChange = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  const totalPages = Math.ceil(total / limit);

  const goToPage = (targetPage: number) => {
    if (targetPage >= 1 && targetPage <= totalPages) {
      setPage(targetPage);
    }
  };

  const pendingCount = tasks.filter((t) => t.status === 'PENDING').length;
  const inProgressCount = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const completedCount = tasks.filter((t) => t.status === 'COMPLETED').length;

  const statusOptions: { value: TaskStatus | 'ALL'; label: string; icon: React.ReactNode }[] = [
    { value: 'ALL', label: '全部', icon: <ListTodo className="h-4 w-4" /> },
    { value: 'PENDING', label: '待处理', icon: <Circle className="h-4 w-4" /> },
    { value: 'IN_PROGRESS', label: '进行中', icon: <Clock className="h-4 w-4" /> },
    { value: 'COMPLETED', label: '已完成', icon: <CheckCircle className="h-4 w-4" /> },
  ];

  const sortOptions = [
    { value: 'createdAt', label: '创建时间' },
    { value: 'dueDate', label: '截止日期' },
    { value: 'priority', label: '优先级' },
    { value: 'status', label: '状态' },
  ];

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      <Header onLogout={logout} onOpenMES={onOpenMES} />

      <main className="max-w-6xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 dark:bg-gray-800 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="bg-indigo-100 p-2 rounded-lg dark:bg-indigo-900/30">
                <ListTodo className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">总任务</p>
                <p className="text-2xl font-bold text-gray-800 dark:text-white">{total}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 dark:bg-gray-800 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="bg-gray-100 p-2 rounded-lg dark:bg-gray-700">
                <Circle className="h-5 w-5 text-gray-600 dark:text-gray-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">待处理</p>
                <p className="text-2xl font-bold text-gray-800 dark:text-white">{pendingCount}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 dark:bg-gray-800 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 p-2 rounded-lg dark:bg-blue-900/30">
                <Clock className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">进行中</p>
                <p className="text-2xl font-bold text-gray-800 dark:text-white">{inProgressCount}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 dark:bg-gray-800 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="bg-green-100 p-2 rounded-lg dark:bg-green-900/30">
                <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">已完成</p>
                <p className="text-2xl font-bold text-gray-800 dark:text-white">{completedCount}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-gray-800 dark:text-white">任务列表</h2>
                {total > 0 && (
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    共 {total} 条，第 {page} / {totalPages} 页
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {statusOptions.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => {
                      setFilterStatus(option.value);
                      setPage(1);
                    }}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      filterStatus === option.value
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700 dark:hover:bg-gray-700'
                    }`}
                  >
                    {option.icon}
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 mb-4">
              <form onSubmit={handleSearch} className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索任务标题或描述..."
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-800 dark:border-gray-700 dark:text-white dark:placeholder-gray-500"
                />
              </form>
              <div className="flex items-center gap-2">
                <ArrowUpDown className="h-5 w-5 text-gray-500 dark:text-gray-400" />
                <select
                  value={sortBy}
                  onChange={(e) => handleSortChange(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:hover:bg-gray-700"
                >
                  {sortOrder === 'asc' ? '↑' : '↓'}
                </button>
              </div>
            </div>

            <TaskForm tags={tags} onTaskCreated={() => { setPage(1); fetchTasks(); }} />

            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 animate-pulse dark:bg-gray-800 dark:border-gray-700">
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 bg-gray-200 rounded-full dark:bg-gray-700" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-gray-200 rounded w-3/4 dark:bg-gray-700" />
                        <div className="h-3 bg-gray-200 rounded w-1/2 dark:bg-gray-700" />
                      </div>
                      <div className="flex gap-2">
                        <div className="w-8 h-8 bg-gray-200 rounded-lg dark:bg-gray-700" />
                        <div className="w-8 h-8 bg-gray-200 rounded-lg dark:bg-gray-700" />
                      </div>
                    </div>
                    <div className="flex gap-2 mt-3">
                      <div className="h-6 bg-gray-200 rounded-full w-16 dark:bg-gray-700" />
                      <div className="h-6 bg-gray-200 rounded-full w-12 dark:bg-gray-700" />
                    </div>
                  </div>
                ))}
              </div>
            ) : tasks.length === 0 ? (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center dark:bg-gray-800 dark:border-gray-700">
                <ListTodo className="h-12 w-12 text-gray-300 mx-auto mb-4 dark:text-gray-600" />
                <p className="text-gray-500 dark:text-gray-400">暂无任务，点击上方按钮添加</p>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  {tasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      tags={tags}
                      onUpdate={fetchTasks}
                      onDelete={() => handleDeleteTask(task.id)}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-6">
                    <button
                      onClick={() => goToPage(1)}
                      disabled={page === 1}
                      className="flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:hover:bg-gray-700"
                    >
                      <SkipBack className="h-4 w-4" />
                      首页
                    </button>
                    <button
                      onClick={() => goToPage(page - 1)}
                      disabled={page === 1}
                      className="flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:hover:bg-gray-700"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      上一页
                    </button>
                    <span className="px-3 py-2 font-medium text-indigo-600 dark:text-indigo-400">
                      {page} / {totalPages}
                    </span>
                    <button
                      onClick={() => goToPage(page + 1)}
                      disabled={page === totalPages}
                      className="flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:hover:bg-gray-700"
                    >
                      下一页
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => goToPage(totalPages)}
                      disabled={page === totalPages}
                      className="flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:hover:bg-gray-700"
                    >
                      末页
                      <SkipForward className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="lg:col-span-1">
            <TagList tags={tags} onTagsChange={setTags} />
          </div>
        </div>
      </main>

      <ConfirmModal
        isOpen={deleteModal.isOpen}
        title="确认删除"
        message="确定要删除这个任务吗？此操作无法撤销。"
        onConfirm={confirmDeleteTask}
        onCancel={() => setDeleteModal({ isOpen: false, taskId: null })}
        confirmText="删除"
        cancelText="取消"
      />
    </div>
  );
};

export default Dashboard;
