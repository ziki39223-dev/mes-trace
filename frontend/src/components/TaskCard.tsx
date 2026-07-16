import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { CheckCircle2, Circle, Clock, AlertCircle, Edit2, Trash2, Calendar } from 'lucide-react';
import type { Task, Tag, TaskStatus, TaskPriority } from '../types';
import { tasksAPI } from '../api';

interface TaskCardProps {
  task: Task;
  tags: Tag[];
  onUpdate: () => void;
  onDelete: () => void;
}

const TaskCard: React.FC<TaskCardProps> = ({ task, tags, onUpdate, onDelete }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    title: task.title,
    description: task.description || '',
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '',
  });
  const [selectedTagIds, setSelectedTagIds] = useState(task.tags.map((t) => t.id));

  const statusConfig: Record<TaskStatus, { label: string; color: string; bgColor: string }> = {
    PENDING: { label: '待处理', color: 'text-gray-600 dark:text-gray-400', bgColor: 'bg-gray-100 dark:bg-gray-700' },
    IN_PROGRESS: { label: '进行中', color: 'text-blue-600 dark:text-blue-400', bgColor: 'bg-blue-100 dark:bg-blue-900/30' },
    COMPLETED: { label: '已完成', color: 'text-green-600 dark:text-green-400', bgColor: 'bg-green-100 dark:bg-green-900/30' },
  };

  const priorityConfig: Record<TaskPriority, { label: string; color: string }> = {
    LOW: { label: '低', color: 'text-green-600 dark:text-green-400' },
    MEDIUM: { label: '中', color: 'text-yellow-600 dark:text-yellow-400' },
    HIGH: { label: '高', color: 'text-red-600 dark:text-red-400' },
  };

  const handleSave = async () => {
    try {
      await tasksAPI.update(task.id, {
        ...editData,
        tagIds: selectedTagIds,
        completedAt: editData.status === 'COMPLETED' ? new Date().toISOString() : null,
      });
      setIsEditing(false);
      onUpdate();
      toast.success('任务更新成功');
    } catch (error) {
      toast.error('更新任务失败');
    }
  };

  const handleToggleComplete = async () => {
    const newStatus = task.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
    try {
      await tasksAPI.update(task.id, {
        status: newStatus,
        completedAt: newStatus === 'COMPLETED' ? new Date().toISOString() : null,
      });
      onUpdate();
      toast.success(newStatus === 'COMPLETED' ? '任务已完成' : '任务已重新激活');
    } catch (error) {
      toast.error('更新任务状态失败');
    }
  };

  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'COMPLETED';

  return (
    <div className={`bg-white rounded-lg shadow-sm border border-gray-200 p-4 transition-all hover:shadow-md dark:bg-gray-800 dark:border-gray-700 ${
      task.status === 'COMPLETED' ? 'opacity-70' : ''
    }`}>
      {isEditing ? (
        <div className="space-y-3">
          <input
            type="text"
            value={editData.title}
            onChange={(e) => setEditData({ ...editData, title: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          />
          <textarea
            value={editData.description}
            onChange={(e) => setEditData({ ...editData, description: e.target.value })}
            placeholder="描述..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:placeholder-gray-500"
            rows={2}
          />
          <div className="flex gap-3">
            <select
              value={editData.status}
              onChange={(e) => setEditData({ ...editData, status: e.target.value as TaskStatus })}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            >
              <option value="PENDING">待处理</option>
              <option value="IN_PROGRESS">进行中</option>
              <option value="COMPLETED">已完成</option>
            </select>
            <select
              value={editData.priority}
              onChange={(e) => setEditData({ ...editData, priority: e.target.value as TaskPriority })}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            >
              <option value="LOW">低优先级</option>
              <option value="MEDIUM">中优先级</option>
              <option value="HIGH">高优先级</option>
            </select>
            <input
              type="date"
              value={editData.dueDate}
              onChange={(e) => setEditData({ ...editData, dueDate: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={() =>
                  setSelectedTagIds((prev) =>
                    prev.includes(tag.id) ? prev.filter((id) => id !== tag.id) : [...prev, tag.id]
                  )
                }
                className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                  selectedTagIds.includes(tag.id)
                    ? 'ring-2 ring-offset-1 ring-indigo-500'
                    : 'opacity-50'
                }`}
                style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
              >
                {tag.name}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              保存
            </button>
            <button
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
            >
              取消
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-start gap-3">
            <button
              onClick={handleToggleComplete}
              className="mt-1 flex-shrink-0 transition-transform hover:scale-110"
            >
              {task.status === 'COMPLETED' ? (
                <CheckCircle2 className="h-6 w-6 text-green-500" />
              ) : (
                <Circle className="h-6 w-6 text-gray-300 hover:text-indigo-500 transition-colors" />
              )}
            </button>
            <div className="flex-1 min-w-0">
              <h3 className={`font-medium ${task.status === 'COMPLETED' ? 'line-through text-gray-500' : 'text-gray-800 dark:text-white'}`}>
                {task.title}
              </h3>
              {task.description && (
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">{task.description}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsEditing(true)}
                className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors dark:text-gray-500 dark:hover:text-indigo-400 dark:hover:bg-indigo-900/20"
              >
                <Edit2 className="h-4 w-4" />
              </button>
              <button
                onClick={onDelete}
                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors dark:text-gray-500 dark:hover:text-red-400 dark:hover:bg-red-900/20"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className={`px-2 py-0.5 rounded-full ${statusConfig[task.status].bgColor} ${statusConfig[task.status].color} font-medium`}>
              {statusConfig[task.status].label}
            </span>
            <span className={`flex items-center gap-1 ${priorityConfig[task.priority].color}`}>
              <AlertCircle className="h-4 w-4" />
              {priorityConfig[task.priority].label}
            </span>
            {task.dueDate && (
              <span className={`flex items-center gap-1 ${isOverdue ? 'text-red-600 dark:text-red-400' : 'text-gray-500 dark:text-gray-400'}`}>
                {isOverdue ? <Clock className="h-4 w-4" /> : <Calendar className="h-4 w-4" />}
                {new Date(task.dueDate).toLocaleDateString('zh-CN')}
              </span>
            )}
          </div>

          {task.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {task.tags.map((tag) => (
                <span
                  key={tag.id}
                  className="px-3 py-1 rounded-full text-sm font-medium"
                  style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
                >
                  {tag.name}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TaskCard;
